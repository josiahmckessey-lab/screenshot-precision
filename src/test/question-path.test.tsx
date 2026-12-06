import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const mocks = vi.hoisted(() => ({ pick: vi.fn(), rpc: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => mocks.pick }));
vi.mock("@/lib/next-doors.functions", () => ({ pick_next_doors: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { rpc: mocks.rpc } }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, params, children, ...props }: { to: string; params?: { slug: string }; children: ReactNode }) =>
    <a href={to.replace("$slug", params?.slug ?? "")} {...props}>{children}</a>,
}));

import { QuestionPath } from "@/components/app/QuestionPath";
import { PATH_PRIVACY } from "@/lib/brand";
import { PRIVACY_SECTIONS } from "@/content/privacy";
import { advance, keepGoing, newSitting, PATH_KEY, PATH_MOMENT_MS, PATH_ORDER, sanitizePath, type PathHook, type PathState } from "@/lib/path";

const hooks: PathHook[] = Array.from({ length: 20 }, (_, index) => ({
  topic_number: index + 1, scene: `Scene ${index + 1}`, ask: `Ask ${index + 1}?`, your_question: `Question ${index + 1}?`,
}));
const all = hooks.map((hook) => hook.topic_number);
const button = (name: string) => screen.getByRole("button", { name });
const stored = () => JSON.parse(sessionStorage.getItem(PATH_KEY) ?? "null") as PathState;
const settle = async () => { await act(async () => { await Promise.resolve(); await Promise.resolve(); }); };
const show = async () => { render(<QuestionPath hooks={hooks} />); await settle(); };
const pass = () => act(() => { vi.advanceTimersByTime(PATH_MOMENT_MS); });

beforeEach(() => {
  vi.useFakeTimers();
  mocks.pick.mockReset(); mocks.pick.mockRejectedValue(new Error("no picker"));
  mocks.rpc.mockReset(); mocks.rpc.mockResolvedValue({ data: null, error: null });
});
afterEach(() => { cleanup(); sessionStorage.clear(); vi.useRealTimers(); });

describe("The question path card", () => {
  it("starts on topic 11 and shows the scene, the ask line and three equal buttons", async () => {
    await show();
    const card = screen.getByTestId("path-card");
    expect(within(card).getByText("Nothing here is graded.")).toBeInTheDocument();
    expect(card.querySelector('svg[role="img"]')).toBeInTheDocument();
    const scene = screen.getByTestId("path-scene");
    const ask = screen.getByTestId("path-ask");
    expect(scene.textContent).toBe("Scene 11");
    expect(ask.textContent).toBe("Ask 11?");
    expect(ask.className).toContain("text-2xl");
    expect(scene.compareDocumentPosition(ask) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const choices = within(card).getAllByRole("button");
    expect(choices.map((item) => item.textContent)).toEqual(["That is familiar", "Maybe", "Not really"]);
    expect(new Set(choices.map((item) => item.className)).size).toBe(1);
    const links = screen.getByTestId("path-links");
    expect(Array.from(links.children).map((item) => item.textContent)).toEqual(["Skip this one", "Ask your own", "Explore questions", "Why am I here?"]);
    expect(within(links).getByRole("link", { name: "Explore questions" })).toHaveAttribute("href", "/examples");
    expect(within(links).getByRole("link", { name: "Why am I here?" })).toHaveAttribute("href", "/why");
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it.each([["That is familiar", "familiar"], ["Maybe", "maybe"]])("records %s once and shows the question line with the picture and next buttons", async (label, choice) => {
    await show();
    fireEvent.click(button(label));
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith("record_tap", { _topic: 11, _choice: choice });
    expect(screen.getByText("So your question may be:")).toBeInTheDocument();
    expect(screen.getByTestId("path-your-question").textContent).toBe("Question 11?");
    expect(screen.getByRole("link", { name: "Show me the picture" })).toHaveAttribute("href", "/topic/topic-11");
    expect(screen.queryByRole("button", { name: label })).toBeNull();
    expect(screen.queryByRole("button", { name: "Skip this one" })).toBeNull();
    fireEvent.click(button("Next question"));
    expect(screen.getByTestId("path-scene").textContent).toBe("Scene 17");
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });

  it("records Not really once, shows the different one line for a moment, then the next card with no question line", async () => {
    await show();
    fireEvent.click(button("Not really"));
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith("record_tap", { _topic: 11, _choice: "not_really" });
    expect(screen.getByTestId("path-moment").textContent).toBe("That is fine. Here is a different one.");
    expect(screen.queryByTestId("path-your-question")).toBeNull();
    expect(screen.queryByTestId("path-scene")).toBeNull();
    pass();
    expect(screen.queryByTestId("path-moment")).toBeNull();
    expect(screen.getByTestId("path-scene").textContent).toBe("Scene 17");
    expect(screen.queryByText("So your question may be:")).toBeNull();
  });

  it("goes to the next card on Skip and records nothing", async () => {
    await show();
    fireEvent.click(button("Skip this one"));
    expect(screen.getByTestId("path-scene").textContent).toBe("Scene 17");
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(stored().taps).toEqual([]);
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

  it("rests after five cards and lists only the familiar and maybe lines", async () => {
    await show();
    fireEvent.click(button("That is familiar")); fireEvent.click(button("Next question")); // 11
    fireEvent.click(button("Not really")); pass(); // 17
    fireEvent.click(button("Skip this one")); // 4
    fireEvent.click(button("Maybe")); fireEvent.click(button("Next question")); // 2
    expect(screen.getByTestId("path-scene").textContent).toBe("Scene 5");
    fireEvent.click(button("Not really")); pass(); // 5
    expect(screen.getByRole("heading", { name: "That is enough for one sitting." })).toBeInTheDocument();
    expect(screen.getByText("What you noticed")).toBeInTheDocument();
    expect(Array.from(screen.getByTestId("path-noticed").children).map((item) => item.textContent)).toEqual(["Question 11?", "Question 2?"]);
    expect(screen.queryByTestId("path-scene")).toBeNull();
    const card = screen.getByTestId("path-card");
    expect(within(card).getByRole("link", { name: "Explore questions" })).toHaveAttribute("href", "/examples");
    expect(within(card).getByRole("link", { name: "Rest for now" })).toHaveAttribute("href", "/examples");
    expect(mocks.rpc).toHaveBeenCalledTimes(4);
    fireEvent.click(button("Keep going"));
    expect(screen.getByTestId("path-scene").textContent).toBe("Scene 1");
    expect(stored().limit).toBe(10);
  });

  it("lists nothing on the rest screen when no card was familiar or maybe", async () => {
    await show();
    for (let card = 0; card < 5; card += 1) fireEvent.click(button("Skip this one"));
    expect(screen.getByRole("heading", { name: "That is enough for one sitting." })).toBeInTheDocument();
    expect(screen.queryByTestId("path-noticed")).toBeNull();
  });

  it("keeps the same card after a refresh", async () => {
    await show();
    fireEvent.click(button("Skip this one"));
    fireEvent.click(button("Maybe"));
    cleanup();
    await show();
    expect(screen.getByTestId("path-your-question").textContent).toBe("Question 17?");
    expect(stored().seen).toEqual([11, 17]);
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
  });

  it("uses the picker's unseen card for the next card and ignores a card already shown", async () => {
    mocks.pick.mockResolvedValueOnce({ picked: [9], ai: true }).mockResolvedValueOnce({ picked: [11], ai: true });
    await show();
    expect(mocks.pick).toHaveBeenCalledWith({ data: { topic_number: 11, candidates: PATH_ORDER.slice(1), trail: [] } });
    fireEvent.click(button("Skip this one"));
    await settle();
    expect(screen.getByTestId("path-scene").textContent).toBe("Scene 9");
    fireEvent.click(button("Skip this one"));
    expect(screen.getByTestId("path-scene").textContent).toBe("Scene 17");
  });

  it("still moves on when the tap count cannot be kept", async () => {
    mocks.rpc.mockRejectedValue(new Error("offline"));
    await show();
    fireEvent.click(button("Maybe"));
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

  it("skips topics without a card and starts over from unusable stored state", () => {
    expect(newSitting([4, 2])!.seen).toEqual([4]);
    expect(newSitting([])).toBeNull();
    expect(sanitizePath({ seen: [11, 11], taps: [], limit: 5, rest: false }, all)).toBeNull();
    expect(sanitizePath({ seen: [11], taps: [{ topic: 11, choice: "typed words" }], limit: 5, rest: false }, all)).toBeNull();
    expect(sanitizePath({ seen: [11], taps: [], limit: 5, rest: false }, [1, 2])).toBeNull();
    expect(sanitizePath("words", all)).toBeNull();
  });

  it("adds the tap counting sentence to the saved section of the privacy page", () => {
    expect(PATH_PRIVACY).toBe("The question cards count taps by topic and by day. No words and no identity are saved.");
    expect(PRIVACY_SECTIONS.find((section) => section.lead === "What is saved.")!.body.endsWith(PATH_PRIVACY)).toBe(true);
  });
});
