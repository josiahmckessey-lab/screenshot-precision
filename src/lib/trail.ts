// Device only: the choices tapped while a picture is read step by step.
// Kept for the visit in session storage, so it is gone when the tab closes.
import { LENS_KEYS } from "./acknowledge";

export const TRAIL_KEY = "gift-trail-v1";
export const TRAIL_CAP = 20;
export const TRAIL_TOKENS = ["adds", "differs", "no", "why", "know", "try", ...LENS_KEYS] as const;
export type TrailToken = (typeof TRAIL_TOKENS)[number];

export const isTrailToken = (value: unknown): value is TrailToken =>
  typeof value === "string" && (TRAIL_TOKENS as readonly string[]).includes(value);

/** Keeps only known tokens, newest last, at most the cap. */
export function sanitizeTrail(value: unknown): TrailToken[] {
  return Array.isArray(value) ? value.filter(isTrailToken).slice(-TRAIL_CAP) : [];
}

export function readTrail(storage?: Storage): TrailToken[] {
  try { return sanitizeTrail(JSON.parse((storage ?? sessionStorage).getItem(TRAIL_KEY) ?? "[]")); }
  catch { return []; }
}

export function addTrail(token: TrailToken, storage?: Storage): TrailToken[] {
  if (!isTrailToken(token)) return readTrail(storage);
  const next = [...readTrail(storage), token].slice(-TRAIL_CAP);
  try { (storage ?? sessionStorage).setItem(TRAIL_KEY, JSON.stringify(next)); } catch { /* Blocked storage only means no trail. */ }
  return next;
}
