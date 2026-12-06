import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: () => ({ select: () => ({ eq: () => ({ in: async () => ({ data: [], error: null }) }) }) }),
} }));
afterEach(() => { cleanup(); localStorage.clear(); kept.load.mockReset(); });

async function open(path: string) {
  routeTree.update({ component: Outlet });
  const queryClient = new QueryClient();
  const router = createRouter({ routeTree, context: { queryClient }, history: createMemoryHistory({ initialEntries: [path] }) });
  await router.load();
  render(<QueryClientProvider client={queryClient}><RouterProvider router={router} /></QueryClientProvider>);
}
const flat = (text: string | null | undefined) => (text ?? "").replace(/\s+/g, " ");

describe("Home and About welcome paragraph", () => {
  it("shows three door cards on home and no question box, quote or long paragraph", async () => {
    await open("/");
    const heading = await screen.findByRole("heading", { level: 1 });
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
    const footer = screen.getByRole("contentinfo");
    expect(footer.querySelectorAll("button")).toHaveLength(1);
    expect(Array.from(footer.querySelectorAll("a")).map((a) => a.getAttribute("href"))).toEqual(["/about", "/privacy", "/references", "/guide"]);
  });

  it("has a quiet replay link under the doors that clears the welcome key", async () => {
    localStorage.setItem(WELCOME_DONE_KEY, "done");
    await open("/");
    const replay = await screen.findByRole("link", { name: "Replay the welcome" });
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

  it("shows the app name heading and short invitation below the restored home lamp", async () => {
    await open("/");
    const heading = await screen.findByRole("heading", { level: 1 });
    expect(heading.textContent).toBe("The Gift");
    const main = heading.closest("main") ?? document.body;
    expect(flat(main.textContent)).not.toContain("Welcome to");
    expect(flat(main.textContent)).not.toContain("Come in.");
    expect(heading.nextElementSibling?.textContent).toBe("Nothing here is graded.");
    const lamp = main.querySelector('svg[role="img"]');
    expect(lamp).toBeInTheDocument();
    expect(lamp?.compareDocumentPosition(heading) && lamp.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    const header = screen.getByRole("banner");
    expect(header.textContent).toBe("");
    expect(header.querySelector("svg")).toBeNull();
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
