// Pure rules for the follow along box. Nothing here calls out, stores or logs.
// A typed line is matched on the device first; only a line these rules cannot place is sent on.

import { FOLLOW_LABELS, IDEAS_ECHO_END, LENS_LABELS } from "@/lib/brand";
import { LENS_KEYS, type LensKey } from "@/lib/acknowledge";
import { LENS_KEYWORDS, lensesFromText } from "@/lib/question-match";
import { sanitizeRelate, validOther, type RelateNote } from "@/lib/relate";

export const FOLLOW_ACTIONS = ["sources", "deeper", "try"] as const;
export type FollowAction = (typeof FOLLOW_ACTIONS)[number];
// relate: how the page being read connects to another topic. Only a topic page can carry it.
export const FOLLOW_INTENTS = [...FOLLOW_ACTIONS, "new", "guide", "none", "relate"] as const;
export type FollowIntent = (typeof FOLLOW_INTENTS)[number];
export type FollowReply = { intent: FollowIntent; lens?: LensKey; capped?: boolean; other?: number; relate?: RelateNote };
export type FollowInput = { text: string; topic_number: number | null; intents: FollowAction[] };

export const FOLLOW_MAX_CHARS = 400;
export const FOLLOW_QUOTE_CHARS = 200;
export const FOLLOW_CHIP_MS = 6000;
// Never before the 18 or older answer, on the Ask page or on the install page.
export const FOLLOW_HIDDEN_PATHS: readonly string[] = ["/ask", "/install"];
// One quiet line at the very foot of these pages, so the bar never sits over help text.
export const FOLLOW_COLLAPSED_PATHS: readonly string[] = ["/safety", "/privacy", "/guide"];

const WORDS: Record<FollowAction, string[]> = {
  sources: ["source", "sources", "research", "proof", "evidence", "study", "studies"],
  deeper: ["deeper", "more", "explain", "why", "detail", "details", "read"],
  try: ["try", "practice", "do", "small", "start"],
};
const SOURCES_PHRASE = "how do we know";
// Small words that carry no request of their own. A line made only of these and rule words is obvious.
const FILLERS = new Set(("a an the me show please where are is what whats can could i you to this that about some tell it of on in go for "
  + "something anything how we know there any give want would like see here page topic picture behind with and or does from science "
  + "field its one thing bit little now next lets us have got say says at be").split(" "));

const isAction = (value: unknown): value is FollowAction => typeof value === "string" && (FOLLOW_ACTIONS as readonly string[]).includes(value);
const isIntent = (value: unknown): value is FollowIntent => typeof value === "string" && (FOLLOW_INTENTS as readonly string[]).includes(value);
const isLens = (value: unknown): value is LensKey => typeof value === "string" && (LENS_KEYS as readonly string[]).includes(value);
const lensWords = Object.values(LENS_KEYWORDS).flat().filter((word) => !word.includes(" "));
const namesField = (word: string) => isLens(word) || lensWords.some((start) => new RegExp(`^${start}`).test(word));

/**
 * Maps an obvious line to what it asks for, or null when the line needs more than word rules.
 * Obvious means every word is a rule word, a field word or a small filler word.
 */
export function ruleIntent(text: string): { intent: FollowAction; lens?: LensKey } | null {
  let line = text.toLowerCase().replace(/[\u2018\u2019']/g, "").replace(/[^a-z0-9\s]/g, " ");
  const counts: Record<FollowAction, number> = { sources: 0, deeper: 0, try: 0 };
  if (line.includes(SOURCES_PHRASE)) { counts.sources += 1; line = line.replace(SOURCES_PHRASE, " "); }
  const fieldWords: string[] = [];
  let last: FollowAction | null = null;
  for (const word of line.split(/\s+/).filter(Boolean)) {
    const action = FOLLOW_ACTIONS.find((key) => WORDS[key].includes(word));
    if (action) { counts[action] += 1; last = action; }
    else if (namesField(word)) fieldWords.push(word);
    else if (!FILLERS.has(word)) return null;
  }
  const lens = lensesFromText(fieldWords.join(" "))[0] ?? fieldWords.find(isLens);
  if (lens) return { intent: "sources", lens };
  if (counts.sources > 0) return { intent: "sources" };
  if (counts.deeper === 0 && counts.try === 0) return null;
  if (counts.deeper !== counts.try) return { intent: counts.deeper > counts.try ? "deeper" : "try" };
  return { intent: last === "try" ? "try" : "deeper" };
}

/** The typed line cut to its limit, the topic number and the actions this page offers; null when there is no line. */
export function sanitizeFollowInput(raw: unknown): FollowInput | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const value = raw as Record<string, unknown>;
  const text = typeof value["text"] === "string" ? value["text"].trim().slice(0, FOLLOW_MAX_CHARS) : "";
  if (!text) return null;
  const number = value["topic_number"];
  const intents = Array.isArray(value["intents"]) ? FOLLOW_ACTIONS.filter((key) => (value["intents"] as unknown[]).includes(key)) : [];
  return { text, topic_number: typeof number === "number" && Number.isInteger(number) && number >= 1 && number <= 20 ? number : null, intents };
}

/**
 * Strict check of a reply object. Anything unexpected becomes a different question.
 * `current` is the topic being read, or null away from a topic page, where relate is never accepted.
 */
export function checkFollowReply(raw: unknown, intents: readonly FollowAction[], current: number | null = null): FollowReply {
  const fallback: FollowReply = { intent: "new" };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return fallback;
  const value = raw as Record<string, unknown>;
  if (Object.keys(value).some((key) => key !== "intent" && key !== "lens" && key !== "capped" && key !== "other" && key !== "relate")) return fallback;
  const intent = value["intent"];
  if (!isIntent(intent)) return fallback;
  if (isAction(intent) && !intents.includes(intent)) return fallback;
  if (intent === "relate") {
    const other = value["other"];
    if (!validOther(other, current)) return fallback;
    if (!("relate" in value)) return { intent, other };
    const relate = sanitizeRelate(value["relate"], current);
    return relate && relate.other.topic_number === other ? { intent, other, relate } : fallback;
  }
  if ("relate" in value) return fallback;
  const lens = value["lens"];
  if (lens !== undefined && lens !== null && !isLens(lens)) return fallback;
  return { intent, ...(intent === "sources" && isLens(lens) ? { lens } : {}), ...(value["capped"] === true ? { capped: true } : {}) };
}

/** Reads the JSON object out of a model reply. The reply text itself is never kept. */
export function parseFollowReply(text: string, intents: readonly FollowAction[], current: number | null = null): FollowReply {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return { intent: "new" };
  try {
    const parsed: unknown = JSON.parse(text.slice(start, end + 1));
    const value = parsed && typeof parsed === "object" ? parsed as Record<string, unknown> : null;
    // The cap flag and the card are set by this app only, never read from a reply.
    return value && ("capped" in value || "relate" in value) ? { intent: "new" } : checkFollowReply(parsed, intents, current);
  } catch {
    return { intent: "new" };
  }
}

export function followLabel(intent: FollowAction | "new", lens?: LensKey): string {
  return lens ? LENS_LABELS[lens] : FOLLOW_LABELS[intent];
}

export function followQuote(text: string): string {
  return text.length > FOLLOW_QUOTE_CHARS ? text.slice(0, FOLLOW_QUOTE_CHARS) + IDEAS_ECHO_END : text;
}
