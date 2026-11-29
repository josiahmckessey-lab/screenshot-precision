// Optional guided scene for a topic. Every read fails closed, so a topic without a scene row is untouched.
import { supabase } from "@/integrations/supabase/client";
import { LENS_KEYS, type LensKey } from "./acknowledge";

export type LensRow = { topic_number: number; lens: string; line: string; sure_label: string; ref_keys: unknown };
export type PageRow = { topic_number: number; slug: string; title: string; home_line: string };
export type SceneLens = {
  lens: LensKey; line: string; sure_label: string;
  behind: { slug: string; title: string; shared: string[] }[];
};
export type SceneDoor = { topic_number: number; slug: string; home_line: string };
export type SceneData = { topic_number: number; ask_question?: string; views: string[]; lenses: SceneLens[]; doors: SceneDoor[] };

const strings = (value: unknown): string[] => Array.isArray(value) ? value.filter((v): v is string => typeof v === "string" && v.trim().length > 0) : [];

/** One entry per field that has a stored line for this topic, each with the other topics that share a source. */
export function buildLenses(topicNumber: number, rows: LensRow[], pages: PageRow[]): SceneLens[] {
  return LENS_KEYS.flatMap((lens) => {
    const row = rows.find((item) => item.topic_number === topicNumber && item.lens === lens && item.line.trim());
    if (!row) return [];
    const keys = strings(row.ref_keys);
    const behind = pages.filter((page) => page.topic_number !== topicNumber).sort((a, b) => a.topic_number - b.topic_number).flatMap((page) => {
      const theirs = new Set(rows.filter((item) => item.topic_number === page.topic_number).flatMap((item) => strings(item.ref_keys)));
      const shared = keys.filter((key) => theirs.has(key));
      return shared.length ? [{ slug: page.slug, title: page.title, shared }] : [];
    });
    return [{ lens, line: row.line, sure_label: row.sure_label, behind }];
  });
}

export function buildDoors(related: unknown, pages: PageRow[]): SceneDoor[] {
  const numbers = Array.isArray(related) ? related.filter((v): v is number => typeof v === "number" && Number.isInteger(v)) : [];
  return [...new Set(numbers)].flatMap((number) => {
    const page = pages.find((item) => item.topic_number === number);
    return page ? [{ topic_number: number, slug: page.slug, home_line: page.home_line }] : [];
  });
}

export async function loadScene(topicNumber: number): Promise<SceneData | null> {
  try {
    if (!Number.isInteger(topicNumber)) return null;
    const scene = await supabase.from("library_scene").select("topic_number,views,ask_question")
      .eq("topic_number", topicNumber).eq("status", "active").maybeSingle();
    if (scene.error || !scene.data || !Array.isArray(scene.data.views)) return null;
    const [lenses, pages, deeper] = await Promise.all([
      supabase.from("library_lenses").select("topic_number,lens,line,sure_label,ref_keys").eq("status", "active"),
      supabase.from("library_pages").select("topic_number,slug,title,home_line").eq("status", "active"),
      supabase.from("library_deeper").select("also_related").eq("topic_number", topicNumber).eq("status", "active").maybeSingle(),
    ]);
    const pageRows = pages.error ? [] : pages.data ?? [];
    return {
      topic_number: topicNumber,
      // The stored question for this picture, when the row has one.
      ...(typeof scene.data.ask_question === "string" && scene.data.ask_question.trim() ? { ask_question: scene.data.ask_question.trim() } : {}),
      views: strings(scene.data.views),
      lenses: buildLenses(topicNumber, lenses.error ? [] : lenses.data ?? [], pageRows),
      doors: buildDoors(deeper.error ? null : deeper.data?.also_related, pageRows),
    };
  } catch { return null; }
}
