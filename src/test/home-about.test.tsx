import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryHistory, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { WELCOME_TEXT, WELCOME_TEXT_START, WHY_PARAGRAPHS } from "@/content/about";
import { WELCOME_QUOTE } from "@/lib/brand";

vi.mock("@/components/app/QuestionBox", () => ({ QuestionBox: () => <div data-testid="question-box" /> }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: () => ({ select: () => ({ eq: () => ({ in: async () => ({ data: [], error: null }) }) }) }),
} }));
afterEach(cleanup);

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
      ["Would you like to ask a question?", "Put one in your own words.", "/ask"],
      ["Would you like to explore some questions?", "See what others have wondered.", "/examples"],
      ["Why am I here?", "A short reason to ask at all.", "/why"],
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
    expect(Array.from(footer.querySelectorAll("a")).map((a) => a.getAttribute("href"))).toEqual(["/about", "/privacy", "/guide"]);
  });

  it("opens the why page with its heading and stored paragraphs", async () => {
    await open("/why");
    const heading = await screen.findByRole("heading", { level: 1, name: "Why ask at all?" });
    const paragraphs = Array.from(heading.parentElement?.querySelectorAll("p") ?? []);
    expect(paragraphs.map((p) => p.textContent)).toEqual([...WHY_PARAGRAPHS]);
    paragraphs.forEach((p) => expect(p.className).toContain("font-display"));
    expect(WHY_PARAGRAPHS[0]).toMatch(/^Most of what a person believes/);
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
