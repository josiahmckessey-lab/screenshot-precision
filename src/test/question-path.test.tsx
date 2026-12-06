import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const mocks = vi.hoisted(() => ({ pick: vi.fn(), rpc: vi.fn(), reduce: false }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => mocks.pick }));
vi.mock("@/lib/next-doors.functions", () => ({ pick_next_doors: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mocks.rpc } }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, params, children, ...props }: { to: string; params?: { slug: string }; children: ReactNode }) =>
    <a href={to.replace("$slug", params?.slug ?? "")} {...props}>{children}</a>,
}));

import { QuestionPath } from "@/components/app/QuestionPath";
import * as brand from "@/lib/brand";
import { PATH_LEAD_INS, PATH_PRIVACY } from "@/lib/brand";
import { PRIVACY_SECTIONS } from "@/content/privacy";
import {
  advance, keepGoing, newSitting, PATH_CHOICES, PATH_KEY, PATH_MOMENT_MS, PATH_ORDER, PATH_TYPING_MS, sanitizePath, sceneLines, type PathHook, type PathState,
} from "@/lib/path";

const hooks: PathHook[] = Array.from({ length: 20 }, (_, index) => ({
  topic_number: index + 1, scene: `First ${index + 1}. Second ${index + 1}? Third ${index + 1}!`, payoff: index + 1 === 4 ? null : `Payoff ${index + 1}.`, your_question: `Question ${index + 1}?`,
}));
const all = hooks.map((hook) => hook.topic_number);
const button = (name: string) => screen.getByRole("button", { name });
const stored = () => JSON.parse(sessionStorage.getItem(PATH_KEY) ?? "null") as PathState;
const settle = async () => { await act(async () => { await Promise.resolve(); await Promise.resolve(); }); };
const show = async () => { render(<QuestionPath hooks={hooks} />); await settle(); };
const wait = (ms: number) => act(() => { vi.advanceTimersByTime(ms); });
/** Lets every pending line finish typing. */
const typed = () => { for (let line = 0; line < 12; line += 1) wait(PATH_TYPING_MS); };
const lines = () => screen.queryAllByTestId("path-line").map((line) => line.textContent);
const thread = () => Array.from(screen.getByTestId("path-thread").querySelectorAll("p[data-testid]")).filter((item) => item.getAttribute("data-testid") !== "path-typing").map((item) => item.textContent);

beforeEach(() => {
  vi.useFakeTimers();
  mocks.reduce = false;
  window.matchMedia = ((query: string) => ({ matches: mocks.reduce && query.includes("reduce"), media: query, onchange: null, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false })) as typeof window.matchMedia;
  mocks.pick.mockReset(); mocks.pick.mockRejectedValue(new Error("no picker"));
  mocks.rpc.mockReset(); mocks.rpc.mockResolvedValue({ data: null, error: null });
});
const standardMedia = window.matchMedia;
afterEach(() => { cleanup(); sessionStorage.clear(); vi.useRealTimers(); window.matchMedia = standardMedia; });

describe("The question thread", () => {
  it("types the lead in, the scene one sentence per line and Does that make sense?, then offers Yes and No", async () => {
    await show();
    expect(lines()).toEqual([]);
    expect(screen.getByTestId("path-typing")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Yes" })).toBeNull();
    wait(PATH_TYPING_MS);
    expect(lines()).toEqual(["Here is a scenario to try."]);
    wait(PATH_TYPING_MS);
    expect(lines()).toEqual(["Here is a scenario to try.", "First 11."]);
    expect(screen.getByTestId("path-typing")).toBeInTheDocument();
    typed();
    expect(lines()).toEqual(["Here is a scenario to try.", "First 11.", "Second 11?", "Third 11!", "Does that make sense?"]);
    screen.getAllByTestId("path-line").forEach((line) => expect(line.className).toContain("font-display"));
    expect(screen.getAllByTestId("path-line")[0]!.parentElement).toHaveAttribute("aria-live", "polite");
    expect(screen.queryByTestId("path-typing")).toBeNull();
    const replies = within(screen.getByTestId("path-thread")).getAllByRole("button");
    expect(replies.map((item) => item.textContent)).toEqual(["Yes", "No"]);
    expect(replies[0]!.className).toBe(replies[1]!.className);
    expect(screen.getAllByTestId("path-line").at(-1)!.compareDocumentPosition(replies[0]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const card = screen.getByTestId("path-card");
    expect(card.className).not.toContain("border");
    expect(card.querySelector("svg")).toBeNull();
    const links = screen.getByTestId("path-links");
    expect(Array.from(links.children).map((item) => item.textContent)).toEqual(["Skip this one", "Ask your own", "Explore", "Start over"]);
    expect(within(links).getByRole("link", { name: "Explore" })).toHaveAttribute("href", "/examples");
    expect(screen.queryByText("Why am I here?")).toBeNull();
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("has no Maybe, Familiar or Not really anywhere", async () => {
    mocks.reduce = true;
    await show();
    for (const name of ["That is familiar", "Maybe", "Not really", "Show me the picture"]) expect(screen.queryByRole("button", { name })).toBeNull();
    expect([...PATH_CHOICES]).toEqual(["yes", "no"]);
    const text = Object.values(brand).flat().filter((value) => typeof value === "string");
    expect(text.filter((value) => ["That is familiar", "Maybe", "Not really"].includes(value))).toEqual([]);
  });

  it("shows every line at once with reduced motion", async () => {
    mocks.reduce = true;
    await show();
    expect(lines()).toEqual(["Here is a scenario to try.", "First 11.", "Second 11?", "Third 11!", "Does that make sense?"]);
    expect(screen.queryByTestId("path-typing")).toBeNull();
    fireEvent.click(button("Yes"));
    expect(thread().slice(5)).toEqual(["Yes", "Payoff 11.", "So maybe the question underneath is:", "Question 11?"]);
    expect(screen.getByRole("link", { name: "Tell me more" })).toBeInTheDocument();
  });

  it("records Yes once, shows the reply on the right, then the payoff, the question line and the two buttons", async () => {
    await show(); typed();
    fireEvent.click(button("Yes"));
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith("record_tap", { _topic: 11, _choice: "yes" });
    wait(0);
    const reply = screen.getByTestId("path-reply");
    expect(reply.textContent).toBe("Yes");
    expect(reply.className).toContain("ml-auto");
    expect(screen.queryByTestId("path-your-question")).toBeNull();
    typed();
    expect(thread().slice(5)).toEqual(["Yes", "Payoff 11.", "So maybe the question underneath is:", "Question 11?"]);
    expect(screen.getByTestId("path-your-question").className).toContain("text-3xl");
    expect(screen.getByRole("link", { name: "Tell me more" })).toHaveAttribute("href", "/topic/topic-11");
    expect(screen.queryByRole("button", { name: "Yes" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Skip this one" })).toBeNull();
    fireEvent.click(button("Another one"));
    typed();
    expect(lines().slice(0, 2)).toEqual(["Picture this for a moment.", "First 17."]);
    expect(screen.queryByTestId("path-reply")).toBeNull();
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });

  it("skips the payoff line when the card has none", async () => {
    mocks.reduce = true;
    sessionStorage.setItem(PATH_KEY, JSON.stringify({ seen: [11, 4], taps: [], limit: 5, rest: false }));
    await show();
    fireEvent.click(button("Yes"));
    expect(thread().slice(-3)).toEqual(["Yes", "So maybe the question underneath is:", "Question 4?"]);
  });

  it("records No once, shows the different one line for a moment, then the next card with no question line", async () => {
    await show(); typed();
    fireEvent.click(button("No"));
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith("record_tap", { _topic: 11, _choice: "no" });
    expect(screen.getByTestId("path-reply").textContent).toBe("No");
    expect(screen.getByTestId("path-moment").textContent).toBe("That is fine. Here is a different one.");
    expect(screen.queryByTestId("path-your-question")).toBeNull();
    wait(PATH_MOMENT_MS); typed();
    expect(screen.queryByTestId("path-moment")).toBeNull();
    expect(lines()[1]).toBe("First 17.");
    expect(screen.queryByText("So maybe the question underneath is:")).toBeNull();
    expect(screen.queryByTestId("path-your-question")).toBeNull();
  });

  it("goes to the next card on Skip and records nothing", async () => {
    mocks.reduce = true;
    await show();
    fireEvent.click(button("Skip this one"));
    expect(lines()[1]).toBe("First 17.");
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(stored().taps).toEqual([]);
  });

  it("cycles the lead in lines by card number in the sitting", async () => {
    mocks.reduce = true;
    expect([...PATH_LEAD_INS]).toEqual(["Here is a scenario to try.", "Picture this for a moment.", "What do you think about this?", "Here is one to think about."]);
    await show();
    const seen = [lines()[0]];
    for (let card = 0; card < 4; card += 1) { fireEvent.click(button("Skip this one")); seen.push(lines()[0]); }
    expect(seen).toEqual([...PATH_LEAD_INS, PATH_LEAD_INS[0]]);
  });

  it("clears the sitting on Start over and begins again at the first card", async () => {
    mocks.reduce = true;
    await show();
    fireEvent.click(button("Yes"));
    fireEvent.click(button("Another one"));
    fireEvent.click(button("Skip this one"));
    expect(stored().seen).toEqual([11, 17, 4]);
    fireEvent.click(button("Start over"));
    expect(stored()).toEqual({ seen: [11], taps: [], limit: 5, rest: false });
    expect(lines().slice(0, 2)).toEqual(["Here is a scenario to try.", "First 11."]);
    expect(button("Yes")).toBeInTheDocument();
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });

  it("puts the cursor in the follow box for Ask your own", async () => {
    const input = document.createElement("input");
    input.id = "follow-input";
    document.body.appendChild(input);
    await show();
    fireEvent.click(button("Ask your own"));
    expect(document.activeElement).toBe(input);
    input.remove();
  });

  it("rests after five cards and lists only the cards answered Yes", async () => {
    mocks.reduce = true;
    await show();
    fireEvent.click(button("Yes")); fireEvent.click(button("Another one")); // 11
    fireEvent.click(button("No")); wait(PATH_MOMENT_MS); // 17
    fireEvent.click(button("Skip this one")); // 4
    fireEvent.click(button("Yes")); fireEvent.click(button("Another one")); // 2
    expect(lines()[1]).toBe("First 5.");
    fireEvent.click(button("No")); wait(PATH_MOMENT_MS); // 5
    expect(screen.getByRole("heading", { name: "That is enough for one sitting." })).toBeInTheDocument();
    expect(Array.from(screen.getByTestId("path-noticed").children).map((item) => item.textContent)).toEqual(["Question 11?", "Question 2?"]);
    expect(screen.queryByTestId("path-thread")).toBeNull();
    const card = screen.getByTestId("path-card");
    expect(within(card).getByRole("link", { name: "Explore questions" })).toHaveAttribute("href", "/examples");
    expect(within(card).getByRole("link", { name: "Rest for now" })).toHaveAttribute("href", "/examples");
    expect(screen.queryByRole("button", { name: "Skip this one" })).toBeNull();
    expect(mocks.rpc).toHaveBeenCalledTimes(4);
    fireEvent.click(button("Keep going"));
    expect(lines()[1]).toBe("First 1.");
    expect(stored().limit).toBe(10);
  });

  it("keeps the same card after a refresh, with an answered card shown in full", async () => {
    mocks.reduce = true;
    await show();
    fireEvent.click(button("Skip this one"));
    fireEvent.click(button("Yes"));
    cleanup();
    mocks.reduce = false;
    await show();
    expect(screen.getByTestId("path-your-question").textContent).toBe("Question 17?");
    expect(stored().seen).toEqual([11, 17]);
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });

  it("uses the picker's unseen card for the next card and ignores a card already shown", async () => {
    mocks.reduce = true;
    mocks.pick.mockResolvedValueOnce({ picked: [9], ai: true }).mockResolvedValueOnce({ picked: [11], ai: true });
    await show();
    expect(mocks.pick).toHaveBeenCalledWith({ data: { topic_number: 11, candidates: PATH_ORDER.slice(1), trail: [] } });
    fireEvent.click(button("Skip this one"));
    await settle();
    expect(lines()[1]).toBe("First 9.");
    fireEvent.click(button("Skip this one"));
    expect(lines()[1]).toBe("First 17.");
  });

  it("still moves on when the tap count cannot be kept", async () => {
    mocks.reduce = true;
    mocks.rpc.mockRejectedValue(new Error("offline"));
    await show();
    fireEvent.click(button("Yes"));
    await settle();
    expect(screen.getByTestId("path-your-question")).toBeInTheDocument();
  });
});

describe("The sitting rules", () => {
  it("follows the standing order and never repeats a card", () => {
    expect(PATH_ORDER).toEqual([11, 17, 4, 2, 5, 1, 3, 7, 6, 8, 9, 10, 12, 13, 14, 15, 16, 18, 19, 20]);
    let state = newSitting(all)!;
    for (let step = 0; step < 40; step += 1) state = state.rest ? keepGoing(state, all, 11) : advance(state, all, state.seen[0]);
    expect(state.seen).toEqual([...PATH_ORDER]);
    expect(new Set(state.seen).size).toBe(20);
    expect(state.rest).toBe(true);
    expect(keepGoing(state, all)).toEqual(state);
  });

  it("skips topics without a card and starts over from unusable stored state, old choices included", () => {
    expect(newSitting([4, 2])!.seen).toEqual([4]);
    expect(newSitting([])).toBeNull();
    expect(sanitizePath({ seen: [11, 11], taps: [], limit: 5, rest: false }, all)).toBeNull();
    expect(sanitizePath({ seen: [11], taps: [{ topic: 11, choice: "typed words" }], limit: 5, rest: false }, all)).toBeNull();
    for (const choice of ["familiar", "maybe", "not_really"]) expect(sanitizePath({ seen: [11], taps: [{ topic: 11, choice }], limit: 5, rest: false }, all)).toBeNull();
    expect(sanitizePath({ seen: [11], taps: [{ topic: 11, choice: "yes" }], limit: 5, rest: false }, all)).not.toBeNull();
    expect(sanitizePath({ seen: [11], taps: [], limit: 5, rest: false }, [1, 2])).toBeNull();
    expect(sanitizePath("words", all)).toBeNull();
  });

  it("splits a scene into one sentence per line", () => {
    expect(sceneLines("You open the app again. You do not even enjoy it anymore.  Your thumb does it anyway.")).toEqual(["You open the app again.", "You do not even enjoy it anymore.", "Your thumb does it anyway."]);
    expect(sceneLines("One line only")).toEqual(["One line only"]);
  });

  it("keeps the tap counting sentence in the saved section of the privacy page", () => {
    expect(PATH_PRIVACY).toBe("The question cards count taps by topic and by day. No words and no identity are saved.");
    expect(PRIVACY_SECTIONS.find((section) => section.lead === "What is saved.")!.body.endsWith(PATH_PRIVACY)).toBe(true);
  });
});
