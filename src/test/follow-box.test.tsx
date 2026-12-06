import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const mocks = vi.hoisted(() => ({
  pathname: "/about", route: vi.fn(), sort: vi.fn(), navigate: vi.fn(), from: vi.fn(), rpc: vi.fn(), page: { slug: "topic-04", title: "Topic four" } as { slug: string; title: string } | null,
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, children, ...props }: { to: string; children: ReactNode }) => <a href={to} {...props}>{children}</a>,
  useLocation: (options?: { select: (location: { pathname: string }) => unknown }) => options ? options.select({ pathname: mocks.pathname }) : { pathname: mocks.pathname },
  useNavigate: () => mocks.navigate,
}));
vi.mock("@/lib/follow-along.functions", () => ({ route_follow: "route" }));
vi.mock("@/lib/match-topics.functions", () => ({ match_topics: "sort" }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (fn: string) => (fn === "route" ? mocks.route : mocks.sort) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from, rpc: mocks.rpc } }));
vi.mock("@/components/app/BackButton", () => ({ BackButton: () => null }));

import { AppShell } from "@/components/app/AppShell";
import { FollowBanner } from "@/components/app/FollowBox";
import { AGE_ACCEPTED_KEY, FOLLOW_PRIVACY, QUESTION_CRISIS_TEXT } from "@/lib/brand";
import { PRIVACY_SECTIONS } from "@/content/privacy";
import { resetFollowMemory, useFollowTarget } from "@/lib/follow-target";
import { IDEAS_SESSION_KEY } from "@/lib/ideas-session";
import { confirmAdult, resetWelcomeMemory, WELCOME_DONE_KEY } from "@/lib/welcome";

const acted = vi.fn();
const related = vi.fn();
function TopicStub({ number = 9 }: { number?: number }) {
  useFollowTarget({ topicNumber: number, slug: "topic-09" }, acted, related);
  return <p>Topic content</p>;
}
const relateCard = { other: { topic_number: 6, slug: "topic-06", title: "Topic six" }, note: null, sentences: ["Nine sentence.", "Six sentence."], shared: [], from: [] };
const sorted = (matches: number[], extra: Record<string, unknown> = {}) => ({ ok: true, matches, sayings: {}, fit: "close", crisis: false, lenses: [], note: null, ...extra });

function show(path: string, children: ReactNode = <p>Page content</p>) {
  mocks.pathname = path;
  return render(<AppShell>{children}</AppShell>);
}
async function send(line: string) {
  const input = within(screen.getByTestId("follow-box")).getByRole("textbox");
  fireEvent.change(input, { target: { value: line } });
  await act(async () => { fireEvent.keyDown(input, { key: "Enter" }); });
}

beforeEach(() => {
  localStorage.setItem(AGE_ACCEPTED_KEY, "true");
  sessionStorage.clear();
  resetFollowMemory();
  for (const mock of [mocks.route, mocks.sort, mocks.navigate, mocks.from, mocks.rpc, acted, related]) mock.mockReset();
  mocks.page = { slug: "topic-04", title: "Topic four" };
  mocks.from.mockImplementation(() => {
    const query = { select: () => query, eq: () => query, maybeSingle: async () => ({ data: mocks.page, error: null }) };
    return query;
  });
  mocks.route.mockResolvedValue({ intent: "none" });
});
afterEach(() => { cleanup(); localStorage.clear(); resetWelcomeMemory(); vi.useRealTimers(); });

describe("Where the follow along box shows", () => {
  it.each(["/about", "/topic/topic-09", "/ideas", "/examples", "/why", "/walk", "/topic/topic-09/more/1"])("is pinned to the foot of %s with a send button of at least 44px", (path) => {
    show(path);
    expect(screen.getByTestId("follow-box").className).toContain("fixed");
    expect(screen.getByPlaceholderText("Ask, or say what you are looking for")).toHaveAttribute("type", "text");
    expect(screen.getByRole("button", { name: "Send" }).className).toContain("size-11");
  });

  it("shows on the home, where the question cards point to it", () => {
    show("/");
    expect(screen.getByTestId("follow-box").className).toContain("fixed");
    expect(document.getElementById("follow-input")).toBeInTheDocument();
  });

  it.each(["/ask", "/install"])("does not show on %s", (path) => {
    show(path);
    expect(screen.queryByTestId("follow-box")).toBeNull();
    expect(screen.queryByTestId("follow-collapsed")).toBeNull();
  });

  it("does not show before the 18 or older answer, or on the 18 or older screen", () => {
    localStorage.clear();
    show("/safety");
    expect(screen.queryByTestId("follow-collapsed")).toBeNull();
    cleanup();
    localStorage.setItem(AGE_ACCEPTED_KEY, "true");
    mocks.pathname = "/about";
    render(<AppShell hideBack hideFooter hideHome><p>Age screen</p></AppShell>);
    expect(screen.queryByTestId("follow-box")).toBeNull();
  });

  it.each(["/privacy", "/safety", "/guide"])("is one quiet line below the footer on %s until tapped", (path) => {
    show(path);
    expect(screen.queryByTestId("follow-box")).toBeNull();
    const line = screen.getByTestId("follow-collapsed");
    expect(line).toHaveTextContent("Ask, or say what you are looking for");
    expect(screen.getByRole("contentinfo").compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.click(line);
    expect(screen.getByTestId("follow-box")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send" })).toBeInTheDocument();
  });

  it("leaves room at the foot of the page so the footer is never covered", () => {
    const { container } = show("/about");
    expect(container.firstElementChild?.className).toContain("var(--follow-bar,0px)");
    expect(document.documentElement.style.getPropertyValue("--follow-bar")).toMatch(/px$/);
    expect(within(screen.getByRole("contentinfo")).getByRole("button", { name: "Crisis help" })).toBeInTheDocument();
    cleanup();
    expect(document.documentElement.style.getPropertyValue("--follow-bar")).toBe("");
  });
});

describe("What the follow along box does with a line", () => {
  it("shows crisis help for a crisis phrase and makes no call", async () => {
    show("/topic/topic-09", <TopicStub />);
    await send("i want to die");
    expect(within(screen.getByTestId("follow-box")).getByText(QUESTION_CRISIS_TEXT)).toBeInTheDocument();
    expect(within(screen.getByTestId("follow-box")).getByRole("link", { name: "Call 988" })).toHaveAttribute("href", "tel:988");
    expect(mocks.route).not.toHaveBeenCalled();
    expect(mocks.sort).not.toHaveBeenCalled();
    expect(acted).not.toHaveBeenCalled();
    expect(screen.queryByTestId("follow-chip")).toBeNull();
  });

  it("sends on Enter and acts on an obvious line at once with no AI call", async () => {
    show("/topic/topic-09", <TopicStub />);
    await send("where are the sources");
    expect(acted).toHaveBeenCalledWith("sources", undefined);
    expect(mocks.route).not.toHaveBeenCalled();
    expect(mocks.sort).not.toHaveBeenCalled();
    expect(screen.getByTestId("follow-chip")).toHaveTextContent("Understood as: Sources");
    expect(screen.getByPlaceholderText("Ask, or say what you are looking for")).toHaveValue("");
  });

  it.each([
    ["explain more", ["deeper", undefined], "Understood as: Go deeper"],
    ["something to try", ["try", undefined], "Understood as: Something to try"],
    ["brain science", ["sources", "brain"], "Understood as: Brain science"],
  ])("understands %s", async (line, call, label) => {
    show("/topic/topic-09", <TopicStub />);
    await send(line);
    expect(acted).toHaveBeenCalledWith(...call);
    expect(screen.getByTestId("follow-chip")).toHaveTextContent(label);
    expect(mocks.route).not.toHaveBeenCalled();
  });

  it("sends from the arrow button too", async () => {
    show("/topic/topic-09", <TopicStub />);
    fireEvent.change(screen.getByPlaceholderText("Ask, or say what you are looking for"), { target: { value: "sources" } });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Send" })); });
    expect(acted).toHaveBeenCalledWith("sources", undefined);
  });

  it("fades the label after six seconds", async () => {
    vi.useFakeTimers();
    show("/topic/topic-09", <TopicStub />);
    await send("sources");
    expect(screen.getByTestId("follow-chip")).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(5999));
    expect(screen.getByTestId("follow-chip")).toBeInTheDocument();
    await act(() => vi.advanceTimersByTimeAsync(2));
    expect(screen.queryByTestId("follow-chip")).toBeNull();
  });

  it("asks route_follow about a line the word rules cannot place", async () => {
    mocks.route.mockResolvedValue({ intent: "try" });
    show("/topic/topic-09", <TopicStub />);
    await send("my brother will not talk to me");
    expect(mocks.route).toHaveBeenCalledWith({ data: { text: "my brother will not talk to me", topic_number: 9, intents: ["sources", "deeper", "try"] } });
    expect(acted).toHaveBeenCalledWith("try", undefined);
    expect(screen.getByTestId("follow-chip")).toHaveTextContent("Understood as: Something to try");
  });

  it("asks route_follow on a page with nothing to open, even for an obvious word", async () => {
    show("/about");
    await send("more");
    expect(mocks.route).toHaveBeenCalledWith({ data: { text: "more", topic_number: null, intents: [] } });
    expect(screen.getByTestId("follow-none")).toHaveTextContent("That did not match anything here yet. Try the topics, or ask a different question.");
    expect(within(screen.getByTestId("follow-none")).getByRole("link", { name: "Try the topics" })).toHaveAttribute("href", "/examples");
    expect(within(screen.getByTestId("follow-none")).getByRole("link", { name: "ask a different question" })).toHaveAttribute("href", "/ask");
  });

  it("hands a relate card to the topic and shows what the line was understood as", async () => {
    mocks.route.mockResolvedValue({ intent: "relate", other: 6, relate: relateCard });
    show("/topic/topic-09", <TopicStub />);
    await send("how does this connect to healing forward");
    expect(related).toHaveBeenCalledWith(relateCard);
    expect(screen.getByTestId("follow-chip")).toHaveTextContent("Understood as: How this relates to Topic six");
    expect(mocks.sort).not.toHaveBeenCalled();
    expect(screen.getByPlaceholderText("Ask, or say what you are looking for")).toHaveValue("");
  });

  it("treats a relate reply that names the current topic, or comes on a page with no topic, as a different question", async () => {
    mocks.sort.mockResolvedValue(null);
    mocks.route.mockResolvedValue({ intent: "relate", other: 9, relate: { ...relateCard, other: { ...relateCard.other, topic_number: 9 } } });
    show("/topic/topic-09", <TopicStub />);
    await send("how does this connect to healing forward");
    expect(related).not.toHaveBeenCalled();
    expect(mocks.sort).toHaveBeenCalledTimes(1);
    cleanup();
    mocks.route.mockResolvedValue({ intent: "relate", other: 6, relate: relateCard });
    show("/about");
    await send("how does this connect to healing forward");
    expect(related).not.toHaveBeenCalled();
    expect(mocks.sort).toHaveBeenCalledTimes(2);
  });

  it("goes to the guide page for a guide line", async () => {
    mocks.route.mockResolvedValue({ intent: "guide" });
    show("/about");
    await send("can somebody talk with me about this");
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/guide" });
    expect(mocks.sort).not.toHaveBeenCalled();
  });

  it("moves to a different single topic and shows the banner with the typed words", async () => {
    mocks.route.mockResolvedValue({ intent: "new" });
    mocks.sort.mockResolvedValue(sorted([4]));
    show("/topic/topic-09", <TopicStub />);
    const line = `my brother will not talk to me ${"z".repeat(230)}`;
    await send(line);
    expect(mocks.sort).toHaveBeenCalledWith({ data: { text: line } });
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/topic/$slug", params: { slug: "topic-04" } });
    expect(sessionStorage.getItem(IDEAS_SESSION_KEY)).toBeNull();
    cleanup();
    render(<><FollowBanner slug="topic-05" /><FollowBanner slug="topic-04" /></>);
    const banner = screen.getByTestId("follow-banner");
    expect(banner).toHaveTextContent("Your question sits closest to Topic four. Here is where it is covered.");
    expect(within(banner).getByText(`${line.slice(0, 200)}...`)).toBeInTheDocument();
    cleanup();
    // The label follows to the new page; the banner is shown once.
    show("/topic/topic-04");
    expect(screen.getByTestId("follow-chip")).toHaveTextContent("Understood as: A different question");
    render(<FollowBanner slug="topic-04" />);
    expect(screen.queryByTestId("follow-banner")).toBeNull();
  });

  it("treats a bad reply as a different question", async () => {
    mocks.route.mockResolvedValue({ intent: "advice", text: "Do this." });
    mocks.sort.mockResolvedValue(sorted([4]));
    show("/topic/topic-09", <TopicStub />);
    await send("my brother will not talk to me");
    expect(mocks.sort).toHaveBeenCalledTimes(1);
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/topic/$slug", params: { slug: "topic-04" } });
  });

  it("opens the next level when the best topic is the current one", async () => {
    mocks.route.mockResolvedValue({ intent: "new" });
    mocks.sort.mockResolvedValue(sorted([9, 4]));
    show("/topic/topic-09", <TopicStub />);
    await send("my brother will not talk to me");
    expect(acted).toHaveBeenCalledWith("deeper", undefined);
    expect(mocks.navigate).not.toHaveBeenCalled();
    expect(screen.getByTestId("follow-chip")).toHaveTextContent("Understood as: Go deeper");
  });

  it("goes to the best topic for a close fit with several topics, with the banner and a link to the other ideas", async () => {
    mocks.route.mockResolvedValue({ intent: "new" });
    mocks.sort.mockResolvedValue(sorted([4, 6, 2], { sayings: { 4: 2 } }));
    show("/topic/topic-09", <TopicStub />);
    await send("my brother will not talk to me");
    expect(mocks.navigate).toHaveBeenCalledTimes(1);
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/topic/$slug", params: { slug: "topic-04" } });
    expect(sessionStorage.getItem(IDEAS_SESSION_KEY)).toBeNull();
    expect(mocks.rpc).not.toHaveBeenCalled();
    cleanup();
    render(<FollowBanner slug="topic-04" />);
    const banner = screen.getByTestId("follow-banner");
    expect(banner).toHaveTextContent("Your question sits closest to Topic four. Here is where it is covered.");
    expect(within(banner).getByText("my brother will not talk to me")).toBeInTheDocument();
    fireEvent.click(within(banner).getByRole("button", { name: "See the other ideas that relate" }));
    expect(mocks.navigate).toHaveBeenLastCalledWith({ to: "/ideas" });
    expect(JSON.parse(sessionStorage.getItem(IDEAS_SESSION_KEY) ?? "null")).toEqual({
      text: "my brother will not talk to me", matches: [4, 6, 2], crisis: false, note: null, sayings: { 4: 2 }, fit: "close",
    });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });

  it("shows the banner with no link for a close fit with one topic", async () => {
    mocks.route.mockResolvedValue({ intent: "new" });
    mocks.sort.mockResolvedValue(sorted([4]));
    show("/topic/topic-09", <TopicStub />);
    await send("my brother will not talk to me");
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/topic/$slug", params: { slug: "topic-04" } });
    cleanup();
    render(<FollowBanner slug="topic-04" />);
    expect(screen.getByTestId("follow-banner")).toHaveTextContent("Your question sits closest to Topic four.");
    expect(screen.queryByRole("button", { name: "See the other ideas that relate" })).toBeNull();
  });

  it("goes to the results for a loose fit, saved on the device as the question box does, with no banner", async () => {
    mocks.route.mockResolvedValue({ intent: "new" });
    mocks.sort.mockResolvedValue(sorted([4, 6, 2], { sayings: { 4: 2 }, fit: "loose" }));
    show("/topic/topic-09", <TopicStub />);
    await send("my brother will not talk to me");
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/ideas" });
    expect(JSON.parse(sessionStorage.getItem(IDEAS_SESSION_KEY) ?? "null")).toEqual({
      text: "my brother will not talk to me", matches: [4, 6, 2], crisis: false, note: null, sayings: { 4: 2 }, fit: "loose",
    });
    cleanup();
    render(<FollowBanner slug="topic-04" />);
    expect(screen.queryByTestId("follow-banner")).toBeNull();
  });

  it("shows crisis help when the sorter flags the line", async () => {
    mocks.route.mockResolvedValue({ intent: "new" });
    mocks.sort.mockResolvedValue(sorted([4, 6], { crisis: true }));
    show("/about");
    await send("there is no point going on like this");
    expect(within(screen.getByTestId("follow-box")).getByText(QUESTION_CRISIS_TEXT)).toBeInTheDocument();
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it("skips the sorter and shows the quiet line when the cap is reached", async () => {
    mocks.route.mockResolvedValue({ intent: "none", capped: true });
    show("/topic/topic-09", <TopicStub />);
    await send("my brother will not talk to me");
    expect(mocks.sort).not.toHaveBeenCalled();
    expect(acted).not.toHaveBeenCalled();
    expect(screen.getByTestId("follow-none")).toBeInTheDocument();
    expect(screen.queryByTestId("follow-chip")).toBeNull();
  });

  it("shows the quiet line when the sorter itself is at the cap", async () => {
    mocks.route.mockResolvedValue({ intent: "new" });
    mocks.sort.mockResolvedValue({ ok: false, matches: [], sayings: {}, fit: "loose", crisis: false, lenses: [], reason: "capped", note: null });
    show("/about");
    await send("my brother will not talk to me");
    expect(screen.getByTestId("follow-none")).toBeInTheDocument();
    expect(mocks.navigate).not.toHaveBeenCalled();
  });

  it("never writes the typed words to the database or to device storage", async () => {
    const setLocal = vi.spyOn(Storage.prototype, "setItem");
    mocks.route.mockResolvedValue({ intent: "new" });
    mocks.sort.mockResolvedValue(sorted([4]));
    show("/topic/topic-09", <TopicStub />);
    await send("my brother will not talk to me");
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalled());
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.from.mock.calls.map(([table]) => table)).toEqual(["library_pages"]);
    expect(setLocal).not.toHaveBeenCalled();
    setLocal.mockRestore();
  });
});

describe("The follow along box on the welcome screens", () => {
  it("shows on the welcome flow once the enter link was tapped, and not before", () => {
    show("/welcome");
    expect(screen.getByTestId("follow-box").className).toContain("fixed");
    cleanup();
    localStorage.clear();
    resetWelcomeMemory();
    show("/welcome");
    expect(screen.queryByTestId("follow-box")).toBeNull();
    act(() => confirmAdult());
    expect(screen.getByTestId("follow-box")).toBeInTheDocument();
  });

  it("reads Ask a question, or type skip on the welcome steps and keeps the usual hint elsewhere", () => {
    show("/welcome");
    expect(screen.getByPlaceholderText("Ask a question, or type skip")).toBeInTheDocument();
    expect(screen.queryByPlaceholderText("Ask, or say what you are looking for")).toBeNull();
    cleanup();
    show("/about");
    expect(screen.getByPlaceholderText("Ask, or say what you are looking for")).toBeInTheDocument();
  });

  it("leaves the fixed bar out where the page holds its own question box", () => {
    mocks.pathname = "/welcome";
    render(<AppShell hideFollow><p>Last step</p></AppShell>);
    expect(screen.queryByTestId("follow-box")).toBeNull();
    expect(screen.queryByTestId("follow-collapsed")).toBeNull();
    expect(screen.getByRole("button", { name: "Crisis help" })).toBeInTheDocument();
  });

  it.each(["skip", "Skip this."])("goes to the home for %s, marks the welcome as seen and makes no call", async (line) => {
    show("/welcome");
    await send(line);
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/" });
    expect(localStorage.getItem(WELCOME_DONE_KEY)).toBe("done");
    expect(mocks.route).not.toHaveBeenCalled();
    expect(mocks.sort).not.toHaveBeenCalled();
  });

  it("goes to the sources page for sources with no call", async () => {
    show("/welcome");
    await send("sources");
    expect(mocks.navigate).toHaveBeenCalledWith({ to: "/references" });
    expect(localStorage.getItem(WELCOME_DONE_KEY)).toBeNull();
    expect(mocks.route).not.toHaveBeenCalled();
    expect(mocks.sort).not.toHaveBeenCalled();
  });

  it("does not treat skip as a command away from the welcome screens", async () => {
    show("/about");
    await send("skip");
    expect(mocks.navigate).not.toHaveBeenCalledWith({ to: "/" });
    expect(localStorage.getItem(WELCOME_DONE_KEY)).toBeNull();
  });

  it("sends a typed question straight to the sorter as a different question", async () => {
    mocks.sort.mockResolvedValue(sorted([4]));
    show("/welcome");
    await send("why do old habits keep pulling at a person");
    expect(mocks.route).not.toHaveBeenCalled();
    expect(mocks.sort).toHaveBeenCalledWith({ data: { text: "why do old habits keep pulling at a person" } });
    await waitFor(() => expect(mocks.navigate).toHaveBeenCalledWith({ to: "/topic/$slug", params: { slug: "topic-04" } }));
  });

  it("still shows crisis help first on the welcome screens", async () => {
    show("/welcome");
    await send("i want to kill myself");
    expect(screen.getByText(QUESTION_CRISIS_TEXT)).toBeInTheDocument();
    expect(mocks.sort).not.toHaveBeenCalled();
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
});

describe("Follow along privacy wording", () => {
  it("is in the short summary and in the section about what is sent out", () => {
    expect(FOLLOW_PRIVACY).toBe("A line typed into the box that follows you is sent to the same AI that sorts questions, only to work out where it belongs. It is not saved and not read by a person.");
    for (const lead of ["In short.", "Where typed text goes."]) expect(PRIVACY_SECTIONS.find((section) => section.lead === lead)?.body).toContain(FOLLOW_PRIVACY);
  });
});
