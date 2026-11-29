import { fireEvent, render, screen, cleanup, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { STARTER_QUESTIONS } from "@/content/starter-questions";
import { ASK_STARTERS, QUESTION_ERROR } from "@/lib/brand";
import type { ReactNode } from "react";

const actions = vi.hoisted(() => ({ insert: vi.fn(), rpc: vi.fn(), sorter: vi.fn(), navigate: vi.fn(), save: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => actions.sorter }));
vi.mock("@tanstack/react-router", () => ({
  useNavigate: () => actions.navigate,
  useLocation: () => ({ pathname: "/" }),
  Link: ({ to, params, children }: { to: string; params?: { slug: string }; children: ReactNode }) =>
    <a href={params ? `/topic/${params.slug}` : to} onClick={(event) => event.preventDefault()}>{children}</a>,
}));
vi.mock("@/lib/match-topics.functions", () => ({ match_topics: vi.fn() }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    from: () => ({
      insert: actions.insert,
      select: () => ({ eq: () => Promise.resolve({ data: [{ topic_number: 4 }] }) }),
    }),
    rpc: actions.rpc,
  },
}));
vi.mock("@/lib/ideas-session", () => ({ saveIdeas: actions.save, markIdeasFresh: vi.fn() }));

import { QuestionBox } from "@/components/app/QuestionBox";

afterEach(() => { cleanup(); vi.clearAllMocks(); });

const STARTER_TEXTS = new Set(STARTER_QUESTIONS.map((question) => question.text));
function chipTexts() {
  return screen.getAllByRole("button").map((button) => button.textContent ?? "").filter((text) => STARTER_TEXTS.has(text));
}
function expectNothingSent() {
  expect(actions.insert).not.toHaveBeenCalled();
  expect(actions.rpc).not.toHaveBeenCalled();
  expect(actions.sorter).not.toHaveBeenCalled();
  expect(actions.save).not.toHaveBeenCalled();
  expect(actions.navigate).not.toHaveBeenCalled();
}

describe("Starter question behavior", () => {
  it.each([
    ["Why can understanding something and changing it be two different things?", "topic-02"],
    ["What does it mean that a person is a seed, not a stamp or clay?", "topic-13"],
    ["Why can a good thing feel less safe than a familiar hard one?", "topic-01"],
    ["What is the difference between wanting something and liking it?", "topic-11"],
    ["How does a small choice today change a later one?", "topic-05"],
    ["What makes coming back to the same place different from starting over?", "topic-07"],
    ["What is a guide, and what does a guide do?", "topic-08"],
    ["What happens in the body before a thought forms?", "topic-04"],
  ])("maps %s to %s", (text, slug) => {
    expect(STARTER_QUESTIONS.find((question) => question.text === text)?.slug).toBe(slug);
  });

  it("opens the examples from a topic question without changing the draft, sending or saving", () => {
    const sessionWrite = vi.spyOn(Storage.prototype, "setItem");
    render(<QuestionBox topicSlug="topic-01" />);
    const input = screen.getByRole("textbox");
    fireEvent.change(input, { target: { value: "An edited question" } });
    const examplesLink = screen.getByRole("link", { name: /Just looking around/ });
    expect(examplesLink).toHaveAttribute("href", "/examples");
    fireEvent.click(examplesLink);
    expect(input).toHaveValue("An edited question");
    expectNothingSent();
    expect(sessionWrite).not.toHaveBeenCalled();
    sessionWrite.mockRestore();
  });

  it("gives the textarea a two line minimum height of 96px", () => {
    render(<QuestionBox />);
    const classes = screen.getByRole("textbox").className.split(/\s+/);
    expect(classes).toContain("min-h-[96px]");
    expect(classes).not.toContain("min-h-14");
  });

  it("leaves the examples link row out of the general question box", () => {
    render(<QuestionBox />);
    expect(screen.queryByRole("link", { name: /Just looking around/ })).toBeNull();
    expect(screen.getByRole("link", { name: "How this is handled" })).toHaveAttribute("href", "/privacy");
  });

  it("fills the textarea from a chip without sending", () => {
    const sessionWrite = vi.spyOn(Storage.prototype, "setItem");
    render(<QuestionBox />);
    const chips = chipTexts();
    expect(chips).toHaveLength(4);
    expect(new Set(chips).size).toBe(4);
    fireEvent.click(screen.getByRole("button", { name: chips[0]! }));
    const input = screen.getByRole("textbox");
    expect(input).toHaveValue(chips[0]!);
    expect(input).toHaveFocus();
    expectNothingSent();
    expect(sessionWrite).not.toHaveBeenCalled();
    sessionWrite.mockRestore();
  });

  it("swaps in four different chips with Show others", () => {
    render(<QuestionBox />);
    let before = chipTexts();
    for (let round = 0; round < 5; round += 1) {
      fireEvent.click(screen.getByRole("button", { name: "Show others" }));
      const after = chipTexts();
      expect(after).toHaveLength(4);
      expect(after.filter((text) => before.includes(text))).toEqual([]);
      before = after;
    }
    expectNothingSent();
  });

  it("sends with Ctrl+Enter or Cmd+Enter, not with plain Enter", async () => {
    actions.rpc.mockResolvedValue({ data: "saved", error: null });
    actions.sorter.mockResolvedValue({ ok: true, matches: [4], crisis: false });
    render(<QuestionBox />);
    const input = screen.getByRole("textbox");
    expect(input).toHaveAttribute("placeholder", "What has been on your mind?");
    fireEvent.change(input, { target: { value: "A typed question" } });
    fireEvent.keyDown(input, { key: "Enter" });
    fireEvent.keyDown(input, { key: "Enter", shiftKey: true });
    expectNothingSent();
    fireEvent.keyDown(input, { key: "Enter", ctrlKey: true });
    expect(screen.getByRole("status")).toHaveTextContent("Finding ideas that relate");
    await waitFor(() => expect(actions.navigate).toHaveBeenCalledTimes(1));
    expect(actions.rpc).toHaveBeenCalledTimes(1);
    cleanup();
    vi.clearAllMocks();
    actions.rpc.mockResolvedValue({ data: "saved", error: null });
    actions.sorter.mockResolvedValue({ ok: true, matches: [4], crisis: false });
    render(<QuestionBox />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Another question" } });
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter", metaKey: true });
    await waitFor(() => expect(actions.rpc).toHaveBeenCalledWith("submit_question", { _topic_slug: null, _body: "Another question" }));
  });

  it("does not send an empty box with Ctrl+Enter", () => {
    render(<QuestionBox />);
    fireEvent.keyDown(screen.getByRole("textbox"), { key: "Enter", ctrlKey: true });
    expectNothingSent();
    expect(screen.getByRole("button", { name: /^Send$/ })).toBeDisabled();
  });

  it("keeps automatic crisis help available when a crisis question cannot be saved", async () => {
    actions.rpc.mockResolvedValue({ data: null, error: null });
    render(<QuestionBox />);
    expect(screen.queryByRole("region", { name: "Crisis help" })).toBeNull();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "I want to kill myself" } });
    fireEvent.click(screen.getByRole("button", { name: /^Send$/ }));
    await screen.findByRole("alert");
    expect(screen.getByRole("region", { name: "Crisis help" })).toBeVisible();
    expect(screen.getByRole("link", { name: "Call 988" })).toHaveAttribute("href", "tel:988");
    expect(screen.getByRole("link", { name: "Call 911" })).toHaveAttribute("href", "tel:911");
    expect(actions.sorter).not.toHaveBeenCalled();
  });

  it.each([
    ["topic-01", "topic-01"],
    [undefined, null],
  ])("saves through submit_question with topic slug %s", async (topicSlug, expectedSlug) => {
    actions.rpc.mockResolvedValue({ data: "3f2b7c1e-0000-4000-8000-000000000000", error: null });
    actions.sorter.mockResolvedValue({ ok: true, matches: [1, 4], crisis: false });
    render(<QuestionBox {...(topicSlug ? { topicSlug } : {})} />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "A typed question" } });
    fireEvent.click(screen.getByRole("button", { name: /^Send$/ }));
    await waitFor(() => expect(actions.navigate).toHaveBeenCalled());
    expect(actions.rpc).toHaveBeenCalledWith("submit_question", { _topic_slug: expectedSlug, _body: "A typed question" });
    expect(actions.insert).not.toHaveBeenCalled();
  });

  it("shows the save error when the function returns nothing", async () => {
    actions.rpc.mockResolvedValue({ data: null, error: null });
    actions.sorter.mockResolvedValue({ ok: true, matches: [], crisis: false });
    render(<QuestionBox />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "A typed question" } });
    fireEvent.click(screen.getByRole("button", { name: /^Send$/ }));
    await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent(QUESTION_ERROR));
    expect(actions.navigate).not.toHaveBeenCalled();
    expect(actions.save).not.toHaveBeenCalled();
  });

  it("passes validated saying numbers and fit into saved device results", async () => {
    actions.rpc.mockResolvedValue({ data: "saved", error: null });
    actions.sorter.mockResolvedValue({ ok: true, matches: [5], sayings: { 5: 3, 8: 1 }, fit: "close", crisis: false });
    render(<QuestionBox />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "A habit" } });
    fireEvent.click(screen.getByRole("button", { name: /^Send$/ }));
    await waitFor(() => expect(actions.save).toHaveBeenCalledWith(sessionStorage, { text: "A habit", matches: [5], sayings: { 5: 3 }, fit: "close", crisis: false, note: null }));
  });

  it("keeps fallback results loose without saying numbers", async () => {
    actions.rpc.mockResolvedValue({ data: "saved", error: null });
    actions.sorter.mockResolvedValue({ ok: false, matches: [], sayings: { 4: 3 }, fit: "close", crisis: false });
    render(<QuestionBox />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "I feel flooded" } });
    fireEvent.click(screen.getByRole("button", { name: /^Send$/ }));
    await waitFor(() => expect(actions.save).toHaveBeenCalledWith(sessionStorage, { text: "I feel flooded", matches: [4], sayings: {}, fit: "loose", crisis: false, note: null }));
  });

  it("keeps a checked note with the saved results, and never beside crisis help", async () => {
    const note = { text: "A short note.", ai: true, lens: "brain", from: [{ topic_number: 5, line: "A stored line.", sure_label: "Supported" }] };
    actions.rpc.mockResolvedValue({ data: "saved", error: null });
    actions.sorter.mockResolvedValue({ ok: true, matches: [5], sayings: {}, fit: "close", crisis: false, note: { ...note, extra: "dropped" } });
    render(<QuestionBox />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "A habit" } });
    fireEvent.click(screen.getByRole("button", { name: /^Send$/ }));
    await waitFor(() => expect(actions.save).toHaveBeenCalledWith(sessionStorage, { text: "A habit", matches: [5], sayings: {}, fit: "close", crisis: false, note }));
    cleanup();
    actions.save.mockClear();
    actions.sorter.mockResolvedValue({ ok: true, matches: [5], sayings: {}, fit: "close", crisis: true, note });
    render(<QuestionBox />);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "A habit" } });
    fireEvent.click(screen.getByRole("button", { name: /^Send$/ }));
    await waitFor(() => expect(actions.save).toHaveBeenCalledWith(sessionStorage, expect.objectContaining({ crisis: true, note: null })));
  });
});

describe("Ask page question box", () => {
  const box = () => screen.getByRole("textbox") as HTMLTextAreaElement;

  it("shows the taller box, its own hint, the starters and a worded send button", () => {
    render(<QuestionBox variant="ask" topicSlug="topic-01" />);
    expect(box().className).toContain("min-h-[110px]");
    expect(box().className).not.toContain("min-h-[96px]");
    expect(box()).toHaveAttribute("placeholder", "Finish a sentence, or begin your own.");
    expect([...ASK_STARTERS]).toEqual(["Why does it feel like", "What would change if", "How is ___ different from ___?", "What makes it so hard to", "Where does ___ come from?"]);
    for (const starter of ASK_STARTERS) expect(screen.getByRole("button", { name: starter }).className).toContain("min-h-[36px]");
    expect(screen.getByRole("button", { name: "Find where this fits" })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Send" })).toBeNull();
    expect(chipTexts()).toEqual([]);
    expect(screen.queryByRole("link", { name: /Just looking around/ })).toBeNull();
    expect(screen.getByRole("link", { name: "How this is handled" })).toHaveAttribute("href", "/privacy");
  });

  it("fills an empty box from a starter and selects the first blank without sending", () => {
    render(<QuestionBox variant="ask" />);
    fireEvent.click(screen.getByRole("button", { name: "How is ___ different from ___?" }));
    expect(box()).toHaveValue("How is ___ different from ___?");
    expect(box()).toHaveFocus();
    expect([box().selectionStart, box().selectionEnd]).toEqual([7, 10]);
    expectNothingSent();
  });

  it("adds a starter on a new line when the box already holds text", () => {
    render(<QuestionBox variant="ask" />);
    fireEvent.change(box(), { target: { value: "Something first" } });
    fireEvent.click(screen.getByRole("button", { name: "Where does ___ come from?" }));
    expect(box()).toHaveValue("Something first\nWhere does ___ come from?");
    expect([box().selectionStart, box().selectionEnd]).toEqual([27, 30]);
    fireEvent.click(screen.getByRole("button", { name: "Why does it feel like" }));
    expect(box()).toHaveValue("Something first\nWhere does ___ come from?\nWhy does it feel like");
    expect(box().selectionStart).toBe(box().value.length);
    expectNothingSent();
  });

  it("sends with the topic passed through from the worded button", async () => {
    actions.rpc.mockResolvedValue({ data: "id", error: null });
    actions.sorter.mockResolvedValue(null);
    render(<QuestionBox variant="ask" topicSlug="topic-09" />);
    fireEvent.change(box(), { target: { value: "Why does it feel like too much" } });
    fireEvent.click(screen.getByRole("button", { name: "Find where this fits" }));
    await waitFor(() => expect(actions.rpc).toHaveBeenCalledWith("submit_question", { _topic_slug: "topic-09", _body: "Why does it feel like too much" }));
  });

  it("leaves the standard box unchanged", () => {
    render(<QuestionBox />);
    expect(box().className).toContain("min-h-[96px]");
    expect(screen.getByRole("button", { name: "Send" })).toBeInTheDocument();
    for (const starter of ASK_STARTERS) expect(screen.queryByRole("button", { name: starter })).toBeNull();
  });
});
