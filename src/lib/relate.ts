// Pure rules for the note that says how the current picture relates to another one.
// Nothing here calls out, stores or logs. The same fence as the results note applies:
// a note that fails any check is replaced by the two stored sentences, word for word.

import { checkNote, cleanNote, readLensLines, type LensLine, type NoteSource } from "@/lib/acknowledge";

export type RelatePage = { topic_number: number; slug: string; title: string; sentence: string };
export type RelateNote = {
  other: { topic_number: number; slug: string; title: string };
  /** The checked AI note, or null when the stored sentences are shown instead. */
  note: string | null;
  /** The current topic's sentence, then the other topic's. */
  sentences: [string, string];
  /** Stored source names both topics rest on. */
  shared: string[];
  /** The stored lines an AI note was written from. Empty without one. */
  from: NoteSource[];
};
export type RelateRequest = { first: LensLine[]; second: LensLine[]; sentences: [string, string]; names: string[]; apart: boolean };

const MAX_TEXT = 600;
const MAX_FROM = 12;
const MAX_SHARED = 12;

const isTopic = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 20;
const isText = (value: unknown, max = MAX_TEXT): value is string => typeof value === "string" && value.trim().length > 0 && value.length <= max;
const record = (raw: unknown): Record<string, unknown> | null => (raw && typeof raw === "object" && !Array.isArray(raw) ? raw as Record<string, unknown> : null);

/** The other topic must be a whole number from 1 to 20 and not the page being read. */
export function validOther(other: unknown, current: number | null): other is number {
  return isTopic(other) && isTopic(current) && other !== current;
}

/** Active page rows, reduced to what the note needs. */
export function readRelatePages(raw: unknown): RelatePage[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((entry: unknown) => {
    const value = record(entry);
    if (!value || !isTopic(value["topic_number"]) || !isText(value["slug"], 80) || !isText(value["title"], 200) || !isText(value["sentence"])) return [];
    return [{ topic_number: value["topic_number"], slug: value["slug"] as string, title: value["title"] as string, sentence: value["sentence"] as string }];
  });
}

/** Stored source names per topic, in stored order, with no repeats. */
export function readLensRefs(raw: unknown): Record<number, string[]> {
  const found: Record<number, string[]> = {};
  if (!Array.isArray(raw)) return found;
  for (const entry of raw) {
    const value = record(entry);
    const keys = value?.["ref_keys"];
    if (!value || !isTopic(value["topic_number"]) || !Array.isArray(keys)) continue;
    const list = found[value["topic_number"]] ?? [];
    for (const key of keys) if (isText(key, 120) && !list.includes(key)) list.push(key);
    found[value["topic_number"]] = list;
  }
  return found;
}

/** Names that appear under both topics. */
export function sharedRefs(first: string[], second: string[]): string[] {
  return first.filter((key, index) => second.includes(key) && first.indexOf(key) === index).slice(0, MAX_SHARED);
}

/** A stored source name without its year, so a note can use it and still hold no digits. */
export const refName = (key: string) => key.replace(/\d+[a-z]?/g, " ").replace(/\s+/g, " ").trim();

const source = (line: LensLine): NoteSource => ({ topic_number: line.topic_number, line: line.line, sure_label: line.sure_label });

/**
 * Decide what the card shows. Crisis, no allowed call, a failed call or a failed check:
 * the two stored sentences with any shared names. Otherwise one checked note and the lines it used.
 */
export async function buildRelate(
  input: { crisis: boolean; current: RelatePage; other: RelatePage; lines: LensLine[]; refs: Record<number, string[]> },
  write: ((request: RelateRequest) => Promise<string>) | null,
): Promise<RelateNote> {
  const first = input.lines.filter((line) => line.topic_number === input.current.topic_number);
  const second = input.lines.filter((line) => line.topic_number === input.other.topic_number);
  const shared = sharedRefs(input.refs[input.current.topic_number] ?? [], input.refs[input.other.topic_number] ?? []);
  const sentences: [string, string] = [input.current.sentence, input.other.sentence];
  const other = { topic_number: input.other.topic_number, slug: input.other.slug, title: input.other.title };
  const fallback: RelateNote = { other, note: null, sentences, shared, from: [] };
  if (input.crisis || !write || !first.length || !second.length) return fallback;
  const names = shared.map(refName).filter(Boolean);
  const sameField = first.some((line) => second.some((theirs) => theirs.lens === line.lens));
  let reply: string;
  try {
    reply = await write({ first, second, sentences, names, apart: !shared.length && !sameField });
  } catch {
    return fallback;
  }
  const text = cleanNote(reply);
  const used = [...first, ...second];
  if (checkNote(text, [...used.map((line) => line.line), ...sentences, ...names])) return fallback;
  return { ...fallback, note: text, from: used.slice(0, MAX_FROM).map(source) };
}

/** Validate a card payload on the device. Anything unusable becomes null. */
export function sanitizeRelate(raw: unknown, current: number | null): RelateNote | null {
  const value = record(raw);
  const other = record(value?.["other"]);
  if (!value || !other || !validOther(other["topic_number"], current) || !isText(other["slug"], 80) || !isText(other["title"], 200)) return null;
  const sentences = value["sentences"];
  if (!Array.isArray(sentences) || sentences.length !== 2 || !isText(sentences[0]) || !isText(sentences[1])) return null;
  const note = value["note"];
  if (note !== null && !isText(note)) return null;
  const shared = Array.isArray(value["shared"]) ? value["shared"].filter((key: unknown): key is string => isText(key, 120)).slice(0, MAX_SHARED) : [];
  const from = readLensLines(Array.isArray(value["from"]) ? value["from"].map((entry: unknown) => ({ ...record(entry), lens: "mind" })) : [])
    .slice(0, MAX_FROM).map(source);
  // An AI written note must always be able to show what it drew from.
  if (note !== null && !from.length) return null;
  return {
    other: { topic_number: other["topic_number"], slug: other["slug"] as string, title: other["title"] as string },
    note, sentences: [sentences[0], sentences[1]], shared, from: note === null ? [] : from,
  };
}
