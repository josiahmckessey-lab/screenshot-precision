import { cleanup, render, screen } from "@testing-library/react";
import { createMemoryHistory, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { QueryClient } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { validateTopicSearch } from "@/lib/topic-screen";

const state = vi.hoisted(() => ({ scene: null as null | { topic_number: number; views: unknown }, tables: [] as string[] }));
vi.mock("@tanstack/react-start", async (original) => ({ ...(await original<typeof import("@tanstack/react-start")>()), useServerFn: () => async () => ({ picked: [], ai: false }) }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: (table: string) => {
  state.tables.push(table);
  const page = { slug: "topic-09", title: "Topic nine", picture: "The stored picture", sentence: "The stored sentence", level1: "", level2: "", level3: "", try_text: "A small step", scripture: [] };
  const single = async () => ({ error: null, data: table === "library_scene" ? state.scene : table === "library_pages" ? page : null });
  const list = Promise.resolve({ error: null, data: [] });
  const chain: Record<string, unknown> = { maybeSingle: single, then: list.then.bind(list) };
  chain["eq"] = () => chain; chain["in"] = () => chain;
  return { select: () => chain };
} } }));

beforeEach(() => { state.scene = null; state.tables = []; });
afterEach(cleanup);

async function open(path: string) {
  routeTree.update({ component: Outlet });
  const router = createRouter({ routeTree, context: { queryClient: new QueryClient() }, history: createMemoryHistory({ initialEntries: [path] }) });
  await router.load();
  render(<RouterProvider router={router} />);
}

describe("Choosing the topic view", () => {
  it("keeps only the full view value in the address", () => {
    expect(validateTopicSearch({ view: "full" }).view).toBe("full");
    expect("view" in validateTopicSearch({ view: "other" })).toBe(false);
    expect("view" in validateTopicSearch({})).toBe(false);
  });
  it("renders the classic page for a topic with no scene row and reads nothing extra", async () => {
    await open("/topic/topic-09");
    expect(await screen.findByRole("heading", { level: 1, name: "Topic nine" })).toBeInTheDocument();
    expect(screen.getByText("The stored sentence")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Take the guided way" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Read the whole page" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
    expect(state.tables).not.toContain("library_lenses");
  });
  it("renders the guided scene when a scene row exists", async () => {
    state.scene = { topic_number: 9, views: ["A stored view"] };
    await open("/topic/topic-09");
    expect(await screen.findByRole("button", { name: "Continue" })).toBeInTheDocument();
    expect(screen.getByText("The stored picture")).toBeInTheDocument();
    expect(screen.queryByText("The stored sentence")).toBeNull();
    expect(screen.getByRole("link", { name: "Read the whole page" })).toHaveAttribute("href", "/topic/topic-09?view=full");
    expect(state.tables).toContain("library_lenses");
  });
  it("renders the classic page with a way back to the guided one when the full view is asked for", async () => {
    state.scene = { topic_number: 9, views: ["A stored view"] };
    await open("/topic/topic-09?view=full");
    expect(await screen.findByText("The stored sentence")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
    expect(screen.getByRole("link", { name: "Take the guided way" })).toHaveAttribute("href", "/topic/topic-09");
  });
});
