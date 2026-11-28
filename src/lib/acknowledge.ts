// Pure checks for the one short note an AI may write on the results screen.
// Nothing here calls out. A note that fails any check is replaced by a stored line.

import { LENS_LABELS, thinNote } from "@/lib/brand";

export const LENS_KEYS = ["brain", "mind", "growth", "together", "thought", "faith"] as const;
export type LensKey = (typeof LENS_KEYS)[number];
export const SURE_LABELS = ["Established", "Supported", "Contested", "Model synthesis"] as const;

export type NoteSource = { topic_number: number; line: string; sure_label: string };
export type LensLine = NoteSource & { lens: LensKey };
export type IdeasNote = { text: string; ai: boolean; lens: LensKey; from: NoteSource[] };

export const NOTE_MAX_WORDS = 45;
export const NOTE_MAX_SENTENCES = 2;
export const NOTE_QUESTION_CHARS = 600;
const MAX_LINES = 3;
const MAX_STORED_CHARS = 600;

const isLens = (value: unknown): value is LensKey => typeof value === "string" && (LENS_KEYS as readonly string[]).includes(value);
const isSure = (value: unknown): value is string => typeof value === "string" && (SURE_LABELS as readonly string[]).includes(value);
const isTopic = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 20;

/** Keep only known field keys, at most 2, no repeats. */
export function sanitizeLenses(raw: unknown): LensKey[] {
  if (!Array.isArray(raw)) return [];
  const seen: LensKey[] = [];
  for (const value of raw) {
    if (!isLens(value) || seen.includes(value)) continue;
    seen.push(value);
    if (seen.length === 2) break;
  }
  return seen;
}

function readSource(raw: unknown): NoteSource | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const value = raw as Record<string, unknown>;
  const line = value["line"];
  if (!isTopic(value["topic_number"]) || typeof line !== "string" || !line.trim() || line.length > MAX_STORED_CHARS || !isSure(value["sure_label"])) return null;
  if (BLOCKED_STORED.test(line)) return null;
  return { topic_number: value["topic_number"], line, sure_label: value["sure_label"] };
}

const BLOCKED_STORED = /\b(?:therap\w*|counsel\w*|treatm\w*)\b/i;

/** Validate stored field lines read from the library. */
export function readLensLines(raw: unknown): LensLine[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((value: unknown) => {
    const source = readSource(value);
    const lens = (value as Record<string, unknown> | null)?.["lens"];
    return source && isLens(lens) ? [{ ...source, lens }] : [];
  });
}

/** Validate a note from the server or from device storage. Anything unusable becomes null. */
export function sanitizeNote(raw: unknown): IdeasNote | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const value = raw as Record<string, unknown>;
  const text = value["text"];
  const lens = value["lens"];
  if (typeof text !== "string" || !text.trim() || text.length > MAX_STORED_CHARS || !isLens(lens) || typeof value["ai"] !== "boolean") return null;
  const from = Array.isArray(value["from"]) ? value["from"].flatMap((entry: unknown) => readSource(entry) ?? []).slice(0, MAX_LINES) : [];
  // An AI written note must always be able to show what it drew from.
  if (value["ai"] && !from.length) return null;
  return { text, ai: value["ai"], lens, from };
}

const sentences = (text: string) => text.split(/(?<=[.!?])\s+/).filter(Boolean);
const words = (text: string) => text.match(/\p{L}[\p{L}']*/gu) ?? [];
const bare = (word: string) => word.replace(/'s$/, "").replace(/'$/, "");

/** Collapse a model reply to one plain line. */
export function cleanNote(reply: string): string {
  return reply.replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, " ").trim();
}

const FIRST_PERSON = /\b(?:i|we|our|ours|my|mine|me|us|myself|ourselves|let's)\b/i;
const DASHES = /[-\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/;
const BLOCKED = /therap|counsel|treatm|should|diagnos|the model|the app/i;
const MARKUP = /[*#_`<>[\]{}|]/;

/**
 * Check a note against the fence. Returns a short reason when it fails, or null when it passes.
 * `lines` are the stored lines the note was written from.
 */
export function checkNote(note: string, lines: string[]): string | null {
  const text = cleanNote(note);
  if (!text) return "empty";
  if (text.split(" ").length > NOTE_MAX_WORDS) return "words";
  const parts = sentences(text);
  if (parts.length > NOTE_MAX_SENTENCES) return "sentences";
  if (FIRST_PERSON.test(text)) return "first_person";
  if (DASHES.test(text)) return "dash";
  if (/\d/.test(text)) return "digit";
  if (BLOCKED.test(text)) return "blocked";
  if (MARKUP.test(text)) return "markup";
  const known = new Set(lines.flatMap((line) => words(cleanNote(line)).map(bare)));
  for (const part of parts) {
    for (const word of words(part).slice(1)) {
      if (!/^\p{Lu}/u.test(word)) continue;
      const name = bare(word);
      if (name !== "God" && !known.has(name)) return "name";
    }
  }
  return null;
}

export type NoteDeps = {
  /** Stored lines for these topics and fields. */
  loadLines: (matches: number[], lenses: LensKey[]) => Promise<LensLine[]>;
  /** The outside call, or null when no call may be made. */
  write: ((lens: LensKey, lines: LensLine[]) => Promise<string>) | null;
};

const source = (line: LensLine): NoteSource => ({ topic_number: line.topic_number, line: line.line, sure_label: line.sure_label });

/**
 * Decide the note for one result. Crisis or no matches: nothing at all.
 * No stored line for the field: the thin note, with no outside call.
 * A reply that fails any check: the first stored line, word for word.
 */
export async function buildNote(
  input: { crisis: boolean; matches: number[]; lenses: LensKey[] },
  deps: NoteDeps,
): Promise<IdeasNote | null> {
  const first = input.lenses[0];
  if (input.crisis || !input.matches.length || !first) return null;
  const all = await deps.loadLines(input.matches, input.lenses);
  const lens = input.lenses.find((key) => all.some((line) => line.lens === key));
  if (!lens) return { text: thinNote(LENS_LABELS[first]), ai: false, lens: first, from: [] };
  const lines = all
    .filter((line) => line.lens === lens && input.matches.includes(line.topic_number))
    .sort((a, b) => input.matches.indexOf(a.topic_number) - input.matches.indexOf(b.topic_number))
    .slice(0, MAX_LINES);
  const lead = lines[0];
  if (!lead) return { text: thinNote(LENS_LABELS[first]), ai: false, lens: first, from: [] };
  const fallback: IdeasNote = { text: lead.line, ai: false, lens, from: [source(lead)] };
  if (!deps.write) return fallback;
  let reply: string;
  try {
    reply = await deps.write(lens, lines);
  } catch {
    return fallback;
  }
  const text = cleanNote(reply);
  if (checkNote(text, lines.map((line) => line.line))) return fallback;
  return { text, ai: true, lens, from: lines.map(source) };
}
