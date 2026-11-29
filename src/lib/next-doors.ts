// Client safe checks for picking next pages. Only tapped tokens and topic numbers are involved, never typed text.
import { sanitizeTrail, type TrailToken } from "./trail";

export const DOORS_SHOWN = 3;
export const DOORS_TIMEOUT_MS = 4000;
export type DoorsInput = { topic_number: number; candidates: number[]; trail: TrailToken[] };
export type DoorsResult = { picked: number[]; ai: boolean };

const isTopicNumber = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 20;

/** Null when the topic or any candidate is not a topic number, or a candidate repeats. Unknown trail tokens are dropped. */
export function sanitizeDoorsInput(data: unknown): DoorsInput | null {
  if (!data || typeof data !== "object" || Array.isArray(data)) return null;
  const input = data as Record<string, unknown>;
  const candidates = input["candidates"];
  if (!isTopicNumber(input["topic_number"]) || !Array.isArray(candidates) || candidates.length === 0 || candidates.length > 20) return null;
  if (!candidates.every(isTopicNumber) || new Set(candidates).size !== candidates.length) return null;
  return { topic_number: input["topic_number"], candidates, trail: sanitizeTrail(input["trail"]) };
}

/** The reply must be a JSON list of one to three different candidate numbers, and nothing else is kept. */
export function parseDoorsReply(reply: string, candidates: number[]): number[] | null {
  const found = /\[[^\[\]]*\]/.exec(reply);
  if (!found) return null;
  try {
    const list: unknown = JSON.parse(found[0]);
    if (!Array.isArray(list) || list.length === 0 || list.length > DOORS_SHOWN) return null;
    if (!list.every((value): value is number => isTopicNumber(value) && candidates.includes(value))) return null;
    return new Set(list).size === list.length ? list : null;
  } catch { return null; }
}

export const fallbackDoors = (candidates: number[]): DoorsResult => ({ picked: candidates.slice(0, DOORS_SHOWN), ai: false });
