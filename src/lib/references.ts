import { supabase } from "@/integrations/supabase/client";

export type ReferenceRow = { topic_number: number; position: number; claim: string; label: string; source: string };
export type ReferenceTopic = { topic_number: number; title: string; sources: ReferenceRow[] };
export type SourcePart = { text: string; italic: boolean };

/** Splits a source into plain and italic parts. Text between single asterisks is italic; nothing is ever treated as markup. */
export function sourceParts(source: string): SourcePart[] {
  const parts: SourcePart[] = [];
  let at = 0;
  for (const match of source.matchAll(/\*([^*]+)\*/g)) {
    if (match.index > at) parts.push({ text: source.slice(at, match.index), italic: false });
    parts.push({ text: match[1] ?? "", italic: true });
    at = match.index + match[0].length;
  }
  if (at < source.length) parts.push({ text: source.slice(at), italic: false });
  return parts;
}

/** One group per active topic, in topic order, each with its sources in stored order. Published titles show as written. */
export function groupReferences(pages: { topic_number: number; title: string }[], rows: ReferenceRow[]): ReferenceTopic[] {
  return [...pages].sort((a, b) => a.topic_number - b.topic_number).map((page) => ({
    topic_number: page.topic_number, title: page.title,
    sources: rows.filter((row) => row.topic_number === page.topic_number)
      .sort((a, b) => a.position - b.position),
  }));
}

export async function loadReferences(): Promise<ReferenceTopic[]> {
  const [pages, rows] = await Promise.all([
    supabase.from("library_pages").select("topic_number,title").eq("status", "active").order("topic_number"),
    supabase.from("library_references").select("topic_number,position,claim,label,source").eq("status", "active").order("topic_number").order("position"),
  ]);
  if (pages.error || rows.error) throw new Error("The sources could not be loaded.");
  return groupReferences(pages.data ?? [], rows.data ?? []);
}

export const referenceHash = (topicNumber: number) => `topic-${topicNumber}`;
/** The topic number named by a "#topic-N" hash, with or without the mark, or null. */
export function hashTopic(hash: string): number | null {
  const match = /^#?topic-(\d+)$/.exec(hash);
  return match ? Number(match[1]) : null;
}
