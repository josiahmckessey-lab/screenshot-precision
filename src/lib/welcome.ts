// The opening flow before the home. Only two things are kept, both on the device:
// the 18 or older answer and whether the welcome was already seen. Yes or No is never kept anywhere.
import { AGE_ACCEPTED_KEY } from "@/lib/brand";

export const WELCOME_DONE_KEY = "gift-welcome-v1";
export const WELCOME_EVENT = "gift-welcome-change";
export const FOLLOW_INPUT_ID = "follow-input";
export const WELCOME_STEPS = ["welcome", "invite", "yes1", "yes2", "yes3", "yes4", "no1", "no_soft", "no2", "no3", "no4"] as const;
export type WelcomeStep = (typeof WELCOME_STEPS)[number];

/** The step each Back link returns to. The first screen has nothing before it. */
export const WELCOME_BACK: Record<WelcomeStep, WelcomeStep | null> = {
  welcome: null, invite: "welcome", yes1: "invite", yes2: "yes1", yes3: "yes2", yes4: "yes3",
  no1: "invite", no_soft: "no1", no2: "no1", no3: "no2", no4: "no3",
};

export function validateWelcomeSearch(search: Record<string, unknown>): { s: WelcomeStep } {
  const value = search["s"];
  return { s: typeof value === "string" && (WELCOME_STEPS as readonly string[]).includes(value) ? value as WelcomeStep : "welcome" };
}

// Used only when the browser refuses device storage, so the flow still moves on for this visit.
let adultInMemory = false;
let doneInMemory = false;
const announce = () => { if (typeof window !== "undefined") window.dispatchEvent(new Event(WELCOME_EVENT)); };

export function readAdult(): boolean {
  try { return localStorage.getItem(AGE_ACCEPTED_KEY) === "true" || adultInMemory; } catch { return adultInMemory; }
}
/** Tapping the enter link confirms 18 or older. Kept on the device only. */
export function confirmAdult() {
  adultInMemory = true;
  try { localStorage.setItem(AGE_ACCEPTED_KEY, "true"); } catch { /* kept for this visit only */ }
  announce();
}
export function welcomeDone(): boolean {
  try { return localStorage.getItem(WELCOME_DONE_KEY) === "done" || doneInMemory; } catch { return doneInMemory; }
}
export function markWelcomeDone() {
  doneInMemory = true;
  try { localStorage.setItem(WELCOME_DONE_KEY, "done"); } catch { /* kept for this visit only */ }
  announce();
}
export function clearWelcome() {
  doneInMemory = false;
  try { localStorage.removeItem(WELCOME_DONE_KEY); } catch { /* nothing to clear */ }
  announce();
}
export function resetWelcomeMemory() { adultInMemory = false; doneInMemory = false; }

/** True when this address must give way to the welcome flow. The safety page is always reachable. */
export function needsWelcome(pathname: string, adult: boolean, done: boolean): boolean {
  if (pathname === "/safety" || pathname === "/welcome") return false;
  return !adult || (pathname === "/" && !done);
}

/** True on any page past the opening. Being there means the welcome was seen, so Home never leads back to it. */
export function pastWelcome(pathname: string, adult: boolean): boolean {
  return adult && pathname !== "/" && pathname !== "/welcome" && pathname !== "/safety";
}

/** The last step of each path holds its own question box in the page, so the fixed bar is left out there. */
export const WELCOME_BOX_STEPS: readonly WelcomeStep[] = ["yes4", "no4"];

/** Typed commands that work on the welcome screens only. */
export function welcomeCommand(line: string): "home" | "sources" | null {
  const words = line.toLowerCase().replace(/[^a-z\s]/g, " ").trim().replace(/\s+/g, " ");
  if (words === "skip" || words === "skip this") return "home";
  return words === "sources" ? "sources" : null;
}
