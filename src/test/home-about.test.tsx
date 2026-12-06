import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { createMemoryHistory, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { WELCOME_TEXT, WELCOME_TEXT_START, WHY_PARAGRAPHS } from "@/content/about";
import { WELCOME_QUOTE } from "@/lib/brand";
import { MIN_WAIT_MS, saveKept } from "@/lib/kept";
import { WELCOME_DONE_KEY } from "@/lib/welcome";
import type { ReactNode } from "react";

vi.mock("@/components/app/QuestionBox", () => ({ QuestionBox: () => <div data-testid="question-box" /> }));
const kept = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock("@/lib/match-topics.functions", async (original) => ({ ...(await original<typeof import("@/lib/match-topics.functions")>()), getKeptTopic: kept.load }));
vi.mock("streamdown", () => ({ Streamdown: ({ children }: { children: ReactNode }) => <div>{children}</div> }));
// The question cards are read from library_hooks; an error there means the three doors show.
const cards = vi.hoisted(() => ({ rows: null as null | { topic_number: number; scene: string; ask: string; payoff: string; your_question: string }[], rpc: vi.fn() }));
vi.mock("@/lib/next-doors.functions", () => ({ pick_next_doors: vi.fn(async () => ({ picked: [], ai: false })) }));
vi.mock("@tanstack/react-start", async (original) => ({ ...(await original<typeof import("@tanstack/react-start")>()), useServerFn: (fn: unknown) => fn }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  rpc: cards.rpc,
  from: () => ({ select: () => ({ eq: () => {
    const reply = Promise.resolve(cards.rows ? { data: cards.rows, error: null } : { data: null, error: { message: "cannot be read" } });
    return Object.assign(reply, { in: async () => ({ data: [], error: null }) });
  } }) }),
} }));
const ROWS = [11, 17, 4].map((n) => ({ topic_number: n, scene: `Scene ${n}.`, ask: `Ask ${n}?`, payoff: `Payoff ${n}.`, your_question: `Question ${n}?` }));
// Asking for less motion shows every thread line at once.
const standardMedia = window.matchMedia;
const lessMotion = () => { window.matchMedia = ((query: string) => ({ matches: query.includes("reduce"), media: query, onchange: null, addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false })) as typeof window.matchMedia; };
afterEach(() => { cleanup(); localStorage.clear(); sessionStorage.clear(); kept.load.mockReset(); cards.rows = null; cards.rpc.mockReset(); window.matchMedia = standardMedia; });

async function open(path: string) {
  routeTree.update({ component: Outlet });
  const queryClient = new QueryClient();
  const router = createRouter({ routeTree, context: { queryClient }, history: createMemoryHistory({ initialEntries: [path] }) });
  await router.load();
  render(<QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>);
}
const flat = (text: string | null | undefined) => (text ?? "").replace(/\s+/g, " ");

describe("Home and About welcome paragraph", () => {
  it("shows the question thread on home with the small line, the quiet links and the follow box, and no card box or lamp", async () => {
    cards.rows = ROWS;
    lessMotion();
    localStorage.setItem("daybreak-adult-v1", "true");
    localStorage.setItem(WELCOME_DONE_KEY, "done");
    await open("/");
    const thread = await screen.findByTestId("path-thread");
    const main = thread.closest("main") ?? document.body;
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("The Gift");
    expect(Array.from(thread.querySelectorAll('[data-testid="path-line"]')).map((line) => line.textContent)).toEqual(["Here is a scenario to try.", "Scene 11.", "Does that make sense?"]);
    expect(main.querySelector('svg[role="img"]')).toBeNull();
    expect(screen.getByTestId("path-card").className).not.toContain("border");
    expect(main.textContent).toContain("Nothing here is graded.");
    expect(main.textContent).not.toContain("Ask 11?");
    expect(screen.queryByTestId("home-doors")).toBeNull();
    expect(main.querySelector("textarea")).toBeNull();
    expect(Array.from(screen.getByTestId("path-links").children).map((item) => item.textContent)).toEqual(["Skip this one", "Ask your own", "Explore", "Start over"]);
    const box = await screen.findByTestId("follow-box");
    fireEvent.click(screen.getByRole("button", { name: "Ask your own" }));
    expect(document.activeElement).toBe(box.querySelector("#follow-input"));
    expect(screen.getByRole("link", { name: "Replay the welcome" })).toBeInTheDocument();
    expect(screen.queryByRole("contentinfo")).toBeNull();
    const bar = screen.getByRole("banner");
    expect(Array.from(bar.querySelectorAll("button")).map((item) => item.textContent || item.getAttribute("aria-label"))).toEqual(["Need help now", "Menu"]);
    fireEvent.click(screen.getByRole("button", { name: "Yes" }));
    expect(cards.rpc).toHaveBeenCalledTimes(1);
    expect(cards.rpc).toHaveBeenCalledWith("record_tap", { _topic: 11, _choice: "yes" });
    expect((await screen.findByTestId("path-your-question")).textContent).toBe("Question 11?");
  });

  it("opens the How this works page with its text and a button back to the questions", async () => {
    await open("/how");
    const heading = await screen.findByRole("heading", { level: 1, name: "How this works" });
    expect(heading.nextElementSibling?.textContent).toBe("The library asks you the questions. You say whether each one makes sense, and it answers with one plain thing researchers have found. Under each answer is a picture, a way to look closer, and the sources, so you can go as deep as you like. Nothing is graded and nothing here is a diagnosis. You can skip any card, ask your own question in the box, or explore the whole list from the menu.");
    expect(screen.getByRole("link", { name: "Back to the questions" })).toHaveAttribute("href", "/");
  });

  it("falls back to the three door cards on home when the question cards cannot be read", async () => {
    await open("/");
    await screen.findByTestId("home-doors");
    const heading = screen.getByRole("heading", { level: 1 });
    const main = heading.closest("main") ?? document.body;
    expect(screen.queryByTestId("question-box")).toBeNull();
    expect(main.querySelector("textarea")).toBeNull();
    expect(flat(main.textContent)).not.toContain(WELCOME_TEXT_START.trim());
    expect(flat(main.textContent)).not.toContain(WELCOME_QUOTE);
    const doors = [
      ["Ask a question", "Put one in your own words.", "/ask"],
      ["Be curious", "Pick one that catches you.", "/examples"],
      ["Why questions?", "A short reason to ask at all.", "/why"],
    ] as const;
    const links = Array.from(main.querySelectorAll("nav a"));
    expect(links.map((a) => a.getAttribute("href"))).toEqual(doors.map((d) => d[2]));
    links.forEach((link, i) => {
      expect(link.className).toContain("min-h-[64px]");
      expect(link.textContent).toBe(`${doors[i]![0]}${doors[i]![1]}`);
      expect(link.querySelector("svg")).toBeInTheDocument();
    });
    expect(screen.queryByRole("link", { name: "Walk the whole path" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Try a few of these" })).toBeNull();
    expect(screen.queryByRole("contentinfo")).toBeNull();
    for (const name of ["About", "Privacy", "Sources", "Find a guide"]) expect(screen.queryByRole("link", { name })).toBeNull();
    expect(screen.queryByText("This library is not professional care or crisis care.")).toBeNull();
  });

  it("has a quiet replay link under the doors that clears the welcome key", async () => {
    localStorage.setItem(WELCOME_DONE_KEY, "done");
    await open("/");
    await screen.findByTestId("home-doors");
    const replay = screen.getByRole("link", { name: "Replay the welcome" });
    const nav = replay.closest("main")?.querySelector("nav");
    expect(nav).toBeTruthy();
    expect(nav!.contains(replay)).toBe(false);
    expect(nav!.compareDocumentPosition(replay) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(replay.getAttribute("href")).toContain("/welcome");
    fireEvent.click(replay);
    expect(localStorage.getItem(WELCOME_DONE_KEY)).toBeNull();
  });

  it("shows the check back above the doors when a kept item is old enough", async () => {
    kept.load.mockResolvedValue({ try_text: "A stored small thing" });
    saveKept({ slug: "topic-10", title: "A topic", at: Date.now() - MIN_WAIT_MS });
    await open("/");
    const small = await screen.findByText("A stored small thing");
    const invitation = screen.getByText("Nothing here is graded.");
    const door = screen.getByRole("link", { name: /Ask a question/ });
    expect(invitation.compareDocumentPosition(small) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(small.compareDocumentPosition(door) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("shows no check back on home for a recently kept item", async () => {
    saveKept({ slug: "topic-10", title: "A topic", at: Date.now() });
    await open("/");
    await screen.findByRole("link", { name: /Why questions\?/ });
    expect(kept.load).not.toHaveBeenCalled();
  });

  it("opens the why page with its heading, four paragraphs and three buttons", async () => {
    await open("/why");
    const heading = await screen.findByRole("heading", { level: 1, name: "Why ask at all?" });
    const paragraphs = Array.from(heading.parentElement?.querySelectorAll("p") ?? []);
    expect(paragraphs.map((p) => p.textContent)).toEqual([...WHY_PARAGRAPHS]);
    paragraphs.forEach((p) => expect(p.className).toContain("font-display"));
    expect(WHY_PARAGRAPHS).toHaveLength(4);
    expect(WHY_PARAGRAPHS[0]).toMatch(/^Most of what a person believes/);
    expect(WHY_PARAGRAPHS[2]).toBe("A person is not a finished thing. Every person is a seed with a real direction, still growing. Asking where that direction points is not a test. It is how the growing gets noticed.");
    expect(WHY_PARAGRAPHS[3]).toBe("Here, a question leads to a picture, a plain sentence, and a way to look closer at the research behind it. Take what fits and leave the rest.");
    const ask = screen.getByRole("link", { name: "Ask a question" });
    const explore = screen.getByRole("link", { name: "Explore some questions" });
    const walk = screen.getByRole("link", { name: "Walk through the whole thing" });
    expect([ask.getAttribute("href"), explore.getAttribute("href"), walk.getAttribute("href")]).toEqual(["/ask", "/examples", "/walk"]);
    expect(explore.compareDocumentPosition(walk) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(ask.compareDocumentPosition(explore) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(walk.className).toContain("border");
    expect(ask.className).toContain("bg-primary");
    expect(explore.className).toContain("border");
    expect(paragraphs.at(-1)!.compareDocumentPosition(ask) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("link", { name: "The Gift home" })).toBeInTheDocument();
  });

  it("shows the app name heading and short invitation below the lamp on the doors home", async () => {
    await open("/");
    await screen.findByTestId("home-doors");
    const heading = screen.getByRole("heading", { level: 1 });
    expect(heading.textContent).toBe("The Gift");
    const main = heading.closest("main") ?? document.body;
    expect(flat(main.textContent)).not.toContain("Welcome to");
    expect(flat(main.textContent)).not.toContain("Come in.");
    expect(heading.nextElementSibling?.textContent).toBe("Nothing here is graded.");
    const lamp = main.querySelector('svg[role="img"]');
    expect(lamp).toBeInTheDocument();
    expect(lamp?.compareDocumentPosition(heading) && lamp.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const header = screen.getByRole("banner");
    expect(header.textContent).toBe("Need help now");
    expect(header.querySelector("a")).toBeNull();
    expect(screen.queryByRole("link", { name: "The Gift home" })).toBeNull();
  });

  it("opens About with the long paragraph and its two links", async () => {
    await open("/about");
    const heading = await screen.findByRole("heading", { level: 1, name: "About" });
    const paragraph = heading.nextElementSibling;
    expect(flat(paragraph?.textContent)).toBe(flat(WELCOME_TEXT));
    const links = Array.from(paragraph?.querySelectorAll("a") ?? []);
    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["walk the whole path", "/walk"],
      ["browse the topics", "/about#topics"],
    ]);
  });
});
