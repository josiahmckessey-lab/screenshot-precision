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
  advance, clearPath, keepGoing, newSitting, PATH_CHOICES, PATH_KEY, PATH_MOMENT_MS, PATH_TYPING_MS, readRecent, RECENT_KEY, recordShown, sanitizePath, sceneLines, shuffledOrder,
  type PathHook, type PathState,
} from "@/lib/path";

const hooks: PathHook[] = Array.from({ length: 20 }, (_, index) => ({
  topic_number: index + 1, scene: `First ${index + 1}. Second ${index + 1}? Third ${index + 1}!`, payoff: index + 1 === 4 ? null : `Payoff ${index + 1}.`, your_question: `Question ${index + 1}?`,
}));
const all = hooks.map((hook) => hook.topic_number);
// A known shuffle, so the thread tests can name the cards. The old fixed order lives only here.
const ORDER = [11, 17, 4, 2, 5, 1, 3, 7, 6, 8, 9, 10, 12, 13, 14, 15, 16, 18, 19, 20];
const seat = (seen: number[] = [11]) => sessionStorage.setItem(PATH_KEY, JSON.stringify({ order: ORDER, seen, taps: [], limit: 5, rest: false }));
const recent = () => JSON.parse(localStorage.getItem(RECENT_KEY) ?? "[]") as unknown[];
const firstLine = () => Number(lines()[1]!.replace(/\D/g, ""));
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
  seat();
});
const standardMedia = window.matchMedia;
afterEach(() => { cleanup(); sessionStorage.clear(); localStorage.clear(); vi.useRealTimers(); window.matchMedia = standardMedia; });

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
    seat([11, 4]);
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

  it("clears the sitting on Start over and reshuffles onto a card not shown lately", async () => {
    mocks.reduce = true;
    await show();
    fireEvent.click(button("Yes"));
    fireEvent.click(button("Another one"));
    fireEvent.click(button("Skip this one"));
    expect(stored().seen).toEqual([11, 17, 4]);
    fireEvent.click(button("Start over"));
    const fresh = stored();
    expect(fresh.seen).toHaveLength(1);
    expect([11, 17, 4]).not.toContain(fresh.seen[0]);
    expect(fresh.taps).toEqual([]);
    expect(fresh.limit).toBe(5);
    expect([...fresh.order].sort((a, b) => a - b)).toEqual(all);
    expect(fresh.order.slice(-3)).toEqual([11, 17, 4]);
    expect(lines().slice(0, 2)).toEqual(["Here is a scenario to try.", `First ${fresh.seen[0]}.`]);
    expect(button("Yes")).toBeInTheDocument();
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });

  it("opens a new visit on a card that is not in the recent list, twice over", async () => {
    mocks.reduce = true;
    const lately = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    for (let visit = 0; visit < 2; visit += 1) {
      sessionStorage.clear();
      localStorage.setItem(RECENT_KEY, JSON.stringify(lately));
      await show();
      expect(lately).not.toContain(firstLine());
      expect(stored().seen).toEqual([firstLine()]);
      cleanup();
    }
  });

  it("notes each card shown on the device, numbers only and never more than ten", async () => {
    mocks.reduce = true;
    await show();
    expect(recent()).toEqual([11]);
    for (let card = 0; card < 5; card += 1) fireEvent.click(button("Skip this one"));
    fireEvent.click(button("Keep going"));
    for (let card = 0; card < 5; card += 1) fireEvent.click(button("Skip this one"));
    fireEvent.click(button("Keep going"));
    for (let card = 0; card < 2; card += 1) fireEvent.click(button("Skip this one"));
    expect(recent()).toEqual(ORDER.slice(3, 13));
    expect(recent().every((item) => typeof item === "number")).toBe(true);
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.pick.mock.calls.every(([call]) => !("recent" in (call as { data: object }).data))).toBe(true);
  });

  it("starts a new sitting on a different card once the old one is cleared, as Start here and Begin do", async () => {
    mocks.reduce = true;
    await show();
    fireEvent.click(button("Skip this one"));
    fireEvent.click(button("Yes"));
    expect(stored().seen).toEqual([11, 17]);
    cleanup();
    clearPath();
    expect(sessionStorage.getItem(PATH_KEY)).toBeNull();
    await show();
    expect([11, 17]).not.toContain(firstLine());
    expect(stored().taps).toEqual([]);
    expect(screen.queryByTestId("path-your-question")).toBeNull();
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
    expect(mocks.pick).toHaveBeenCalledWith({ data: { topic_number: 11, candidates: ORDER.slice(1), trail: [] } });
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
  it("follows the sitting's own shuffle and never repeats a card", () => {
    let state = newSitting(all)!;
    const order = [...state.order];
    for (let step = 0; step < 40; step += 1) state = state.rest ? keepGoing(state, all, order[0]) : advance(state, all, state.seen[0]);
    expect(state.seen).toEqual(order);
    expect(new Set(state.seen).size).toBe(20);
    expect(state.rest).toBe(true);
    expect(keepGoing(state, all)).toEqual(state);
  });

  it("has no fixed order: sittings differ, and the first card comes from the shuffle", async () => {
    expect(Object.keys(await import("@/lib/path"))).not.toContain("PATH_ORDER");
    const orders = new Set(Array.from({ length: 30 }, () => newSitting(all)!.order.join(",")));
    expect(orders.size).toBeGreaterThan(1);
    const firsts = new Set(Array.from({ length: 200 }, () => newSitting(all)!.seen[0]));
    expect(firsts.size).toBeGreaterThan(5);
    // The same roll gives the same shuffle, so the order comes from the roll and nothing else.
    expect(shuffledOrder(all, [], () => 0)).toEqual(shuffledOrder(all, [], () => 0));
    expect(shuffledOrder(all, [], () => 0)).not.toEqual(shuffledOrder(all, [], () => 0.999));
  });

  it("puts cards not shown recently first, with the most recently shown last", () => {
    const lately = [3, 9, 14, 20];
    for (let round = 0; round < 20; round += 1) {
      const order = shuffledOrder(all, lately);
      expect([...order].sort((a, b) => a - b)).toEqual(all);
      expect(order.slice(-4)).toEqual(lately);
      expect(lately).not.toContain(newSitting(all, lately)!.seen[0]);
    }
    expect(shuffledOrder([4, 2], [2, 4])).toEqual([2, 4]);
  });

  it("keeps the recent list to ten numbers, newest last, and drops anything else found there", () => {
    for (let topic = 1; topic <= 14; topic += 1) recordShown(topic);
    recordShown(7);
    expect(readRecent()).toEqual([5, 6, 8, 9, 10, 11, 12, 13, 14, 7]);
    recordShown(1); recordShown(2);
    expect(readRecent()).toEqual([8, 9, 10, 11, 12, 13, 14, 7, 1, 2]);
    recordShown(99); recordShown(2.5);
    expect(readRecent()).toHaveLength(10);
    localStorage.setItem(RECENT_KEY, JSON.stringify(["words", 4, { topic: 5 }, 4, 21, 6]));
    expect(readRecent()).toEqual([4, 6]);
    localStorage.setItem(RECENT_KEY, "not a list");
    expect(readRecent()).toEqual([]);
  });

  it("skips topics without a card and starts over from unusable stored state, old choices included", () => {
    expect([4, 2]).toContain(newSitting([4, 2])!.seen[0]);
    expect(newSitting([])).toBeNull();
    expect(sanitizePath({ seen: [11], taps: [], limit: 5, rest: false }, all)).toBeNull();
    expect(sanitizePath({ order: [17, 4], seen: [11], taps: [], limit: 5, rest: false }, all)).toBeNull();
    expect(sanitizePath({ order: ORDER, seen: [11, 11], taps: [], limit: 5, rest: false }, all)).toBeNull();
    expect(sanitizePath({ order: ORDER, seen: [11], taps: [{ topic: 11, choice: "typed words" }], limit: 5, rest: false }, all)).toBeNull();
    for (const choice of ["familiar", "maybe", "not_really"]) expect(sanitizePath({ order: ORDER, seen: [11], taps: [{ topic: 11, choice }], limit: 5, rest: false }, all)).toBeNull();
    expect(sanitizePath({ order: ORDER, seen: [11], taps: [{ topic: 11, choice: "yes" }], limit: 5, rest: false }, all)).not.toBeNull();
    expect(sanitizePath({ order: ORDER, seen: [11], taps: [], limit: 5, rest: false }, [1, 2])).toBeNull();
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
