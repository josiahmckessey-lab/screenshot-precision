// The question path on the home: one card at a time. The sitting (cards seen and taps) is kept
// in session storage only, so it is gone when the tab closes. A tap sends a topic number and one
// of two fixed choices to a counter, with no words and no identity.
export const PATH_KEY = "gift-path-v1";
export const PATH_ORDER: readonly number[] = [11, 17, 4, 2, 5, 1, 3, 7, 6, 8, 9, 10, 12, 13, 14, 15, 16, 18, 19, 20];
export const PATH_SITTING = 5;
export const PATH_MOMENT_MS = 1800;
export const PATH_TYPING_MS = 600;
export const PATH_CHOICES = ["yes", "no"] as const;
export type PathChoice = (typeof PATH_CHOICES)[number];
export type PathTap = { topic: number; choice: PathChoice };
/** `seen` holds the cards shown this sitting in order, and its last entry is the card on screen. */
export type PathState = { seen: number[]; taps: PathTap[]; limit: number; rest: boolean };
export type PathHook = { topic_number: number; scene: string; payoff: string | null; your_question: string };

const isTopic = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 20;
const isChoice = (value: unknown): value is PathChoice => typeof value === "string" && (PATH_CHOICES as readonly string[]).includes(value);

export const pathSlug = (topic: number) => `topic-${String(topic).padStart(2, "0")}`;

/** Cards not yet shown this sitting, in the standing order, limited to topics that have a card. */
export function unseenCards(state: PathState, available: readonly number[]): number[] {
  return PATH_ORDER.filter((topic) => available.includes(topic) && !state.seen.includes(topic));
}

export function newSitting(available: readonly number[]): PathState | null {
  const first = PATH_ORDER.find((topic) => available.includes(topic));
  return first === undefined ? null : { seen: [first], taps: [], limit: PATH_SITTING, rest: false };
}

/** Null for anything that is not a usable sitting, so a fresh one starts instead. */
export function sanitizePath(value: unknown, available: readonly number[]): PathState | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  const seen = input["seen"];
  const taps = input["taps"];
  const limit = input["limit"];
  if (!Array.isArray(seen) || seen.length === 0 || !seen.every(isTopic) || new Set(seen).size !== seen.length) return null;
  if (!seen.every((topic) => available.includes(topic))) return null;
  if (typeof limit !== "number" || !Number.isInteger(limit) || limit < PATH_SITTING || limit % PATH_SITTING !== 0 || seen.length > limit) return null;
  if (!Array.isArray(taps)) return null;
  const kept: PathTap[] = [];
  for (const tap of taps) {
    if (!tap || typeof tap !== "object") return null;
    const { topic, choice } = tap as Record<string, unknown>;
    if (!isTopic(topic) || !isChoice(choice) || !seen.includes(topic) || kept.some((item) => item.topic === topic)) return null;
    kept.push({ topic, choice });
  }
  return { seen: [...seen], taps: kept, limit, rest: input["rest"] === true };
}

export function readPath(available: readonly number[], storage?: Storage): PathState | null {
  try { return sanitizePath(JSON.parse((storage ?? sessionStorage).getItem(PATH_KEY) ?? "null"), available); }
  catch { return null; }
}

export function savePath(state: PathState, storage?: Storage) {
  try { (storage ?? sessionStorage).setItem(PATH_KEY, JSON.stringify(state)); } catch { /* Blocked storage only means a refresh starts over. */ }
}

export const currentCard = (state: PathState): number => state.seen[state.seen.length - 1] ?? 0;
export const tapFor = (state: PathState, topic: number): PathChoice | null => state.taps.find((tap) => tap.topic === topic)?.choice ?? null;

/** One tap per card: a second tap on the same card changes nothing. */
export function withTap(state: PathState, topic: number, choice: PathChoice): PathState {
  return tapFor(state, topic) ? state : { ...state, taps: [...state.taps, { topic, choice }] };
}

/** The suggested card is used only when it has not been shown yet; otherwise the next unseen card in order. */
export function nextCard(state: PathState, available: readonly number[], suggested?: number | null): number | null {
  const open = unseenCards(state, available);
  if (suggested != null && open.includes(suggested)) return suggested;
  return open[0] ?? null;
}

/** Moves to the next card, or to the rest screen once the sitting is full or no card is left. */
export function advance(state: PathState, available: readonly number[], suggested?: number | null): PathState {
  const next = nextCard(state, available, suggested);
  if (state.seen.length >= state.limit || next === null) return { ...state, rest: true };
  return { ...state, seen: [...state.seen, next] };
}

/** Five more cards. Stays on the rest screen when every card was already shown. */
export function keepGoing(state: PathState, available: readonly number[], suggested?: number | null): PathState {
  const next = nextCard(state, available, suggested);
  if (next === null) return { ...state, rest: true };
  return { ...state, seen: [...state.seen, next], limit: state.limit + PATH_SITTING, rest: false };
}

/** Topics answered Yes this sitting, in the order they were shown. */
export function noticed(state: PathState): number[] {
  return state.seen.filter((topic) => tapFor(state, topic) === "yes");
}

/** The scene as one sentence per line. */
export function sceneLines(scene: string): string[] {
  return scene.split(/(?<=[.!?])\s+/).map((line) => line.trim()).filter(Boolean);
}

/** Starts the sitting again at the first card. */
export function startOver(available: readonly number[], storage?: Storage): PathState | null {
  try { (storage ?? sessionStorage).removeItem(PATH_KEY); } catch { /* Nothing to clear. */ }
  const fresh = newSitting(available);
  if (fresh) savePath(fresh, storage);
  return fresh;
}
