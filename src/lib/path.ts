// The question path: one card at a time. The sitting (its shuffled order, cards seen and taps) is
// kept in session storage only, so it is gone when the tab closes. The last few card numbers shown
// stay in local storage so a new sitting opens on a card not shown lately. A tap sends a topic
// number and one of two fixed choices to a counter, with no words and no identity.
export const PATH_KEY = "gift-path-v1";
export const RECENT_KEY = "gift-recent-v1";
export const RECENT_MAX = 10;
export const PATH_SITTING = 5;
export const PATH_MOMENT_MS = 1800;
export const PATH_TYPING_MS = 600;
export const PATH_CHOICES = ["yes", "no"] as const;
export type PathChoice = (typeof PATH_CHOICES)[number];
export type PathTap = { topic: number; choice: PathChoice };
/** `order` is this sitting's shuffle. `seen` holds the cards shown in order, and its last entry is the card on screen. */
export type PathState = { order: number[]; seen: number[]; taps: PathTap[]; limit: number; rest: boolean };
export type PathHook = { topic_number: number; scene: string; payoff: string | null; your_question: string };

const isTopic = (value: unknown): value is number => typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 20;
const isChoice = (value: unknown): value is PathChoice => typeof value === "string" && (PATH_CHOICES as readonly string[]).includes(value);

export const pathSlug = (topic: number) => `topic-${String(topic).padStart(2, "0")}`;

/** Cards not yet shown this sitting, in the sitting's own shuffled order, limited to topics that have a card. */
export function unseenCards(state: PathState, available: readonly number[]): number[] {
  return state.order.filter((topic) => available.includes(topic) && !state.seen.includes(topic));
}

/** The last card numbers shown on this device, oldest first. Numbers only, and never sent anywhere. */
export function readRecent(storage?: Storage): number[] {
  try {
    const value: unknown = JSON.parse((storage ?? localStorage).getItem(RECENT_KEY) ?? "[]");
    if (!Array.isArray(value)) return [];
    return [...new Set(value.filter(isTopic))].slice(-RECENT_MAX);
  } catch { return []; }
}

/** Notes a card as shown, newest last, keeping only the last ten. */
export function recordShown(topic: number, storage?: Storage) {
  if (!isTopic(topic)) return;
  try {
    const next = [...readRecent(storage).filter((item) => item !== topic), topic].slice(-RECENT_MAX);
    (storage ?? localStorage).setItem(RECENT_KEY, JSON.stringify(next));
  } catch { /* Blocked storage only means the next sitting may open on a familiar card. */ }
}

/** A fresh shuffle of the cards, with those not shown recently first and the most recently shown last. */
export function shuffledOrder(available: readonly number[], recent: readonly number[] = [], random: () => number = Math.random): number[] {
  const cards = [...new Set(available.filter(isTopic))];
  for (let index = cards.length - 1; index > 0; index -= 1) {
    const swap = Math.min(index, Math.max(0, Math.floor(random() * (index + 1))));
    [cards[index], cards[swap]] = [cards[swap]!, cards[index]!];
  }
  const lately = cards.filter((topic) => recent.includes(topic)).sort((a, b) => recent.indexOf(a) - recent.indexOf(b));
  return [...cards.filter((topic) => !recent.includes(topic)), ...lately];
}

export function newSitting(available: readonly number[], recent: readonly number[] = [], random?: () => number): PathState | null {
  const order = shuffledOrder(available, recent, random);
  const first = order[0];
  return first === undefined ? null : { order, seen: [first], taps: [], limit: PATH_SITTING, rest: false };
}

/** Null for anything that is not a usable sitting, so a fresh one starts instead. */
export function sanitizePath(value: unknown, available: readonly number[]): PathState | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  const seen = input["seen"];
  const taps = input["taps"];
  const limit = input["limit"];
  const order = input["order"];
  // A sitting saved before the shuffle has no order of its own, so a fresh one starts.
  if (!Array.isArray(order) || !order.every(isTopic) || new Set(order).size !== order.length) return null;
  if (!Array.isArray(seen) || seen.length === 0 || !seen.every(isTopic) || new Set(seen).size !== seen.length) return null;
  if (!seen.every((topic) => available.includes(topic) && order.includes(topic))) return null;
  if (typeof limit !== "number" || !Number.isInteger(limit) || limit < PATH_SITTING || limit % PATH_SITTING !== 0 || seen.length > limit) return null;
  if (!Array.isArray(taps)) return null;
  const kept: PathTap[] = [];
  for (const tap of taps) {
    if (!tap || typeof tap !== "object") return null;
    const { topic, choice } = tap as Record<string, unknown>;
    if (!isTopic(topic) || !isChoice(choice) || !seen.includes(topic) || kept.some((item) => item.topic === topic)) return null;
    kept.push({ topic, choice });
  }
  return { order: [...order], seen: [...seen], taps: kept, limit, rest: input["rest"] === true };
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

/** The suggested card is used only when it has not been shown yet; otherwise the next unseen card in the sitting's shuffle. */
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

/** Drops the sitting, so the questions page opens a new one. Used by Start here and the welcome Begin links. */
export function clearPath(storage?: Storage) {
  try { (storage ?? sessionStorage).removeItem(PATH_KEY); } catch { /* Nothing to clear. */ }
}

/** Starts a new sitting with a new shuffle, opening on a card not shown lately. */
export function startOver(available: readonly number[], storage?: Storage): PathState | null {
  clearPath(storage);
  const fresh = newSitting(available, readRecent());
  if (fresh) savePath(fresh, storage);
  return fresh;
}
