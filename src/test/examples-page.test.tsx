import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createMemoryHistory, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { STARTER_GROUPS, STARTER_QUESTIONS } from "@/content/starter-questions";

vi.mock("@/integrations/supabase/client", () => ({ supabase: {
  from: (table: string) => ({ select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({
    data: table === "library_deeper" ? null : { slug: "topic-02", title: "A topic", picture: "A picture", sentence: "A sentence", scripture: [] }, error: null,
  }) }) }) }) }),
} }));
afterEach(cleanup);

describe("All starter questions", () => {
  it("keeps all existing entries in the last group and adds fourteen other ways in", () => {
    expect(STARTER_GROUPS).toEqual(["Out of curiosity", "For someone else", "Everyday life", "When something is hard"]);
    expect(STARTER_GROUPS.map((group) => STARTER_QUESTIONS.filter((question) => question.group === group).length)).toEqual([6, 4, 4, 8]);
    expect(STARTER_QUESTIONS.slice(0, 14).map((question) => question.slug)).toEqual([
      "topic-01", "topic-02", "topic-03", "topic-05", "topic-11", "topic-13",
      "topic-08", "topic-18", "topic-19", "topic-12", "topic-04", "topic-17", "topic-20", "topic-16",
    ]);
    expect(STARTER_QUESTIONS.slice(14).map((question) => question.slug)).toEqual(["topic-02", "topic-13", "topic-01", "topic-11", "topic-05", "topic-07", "topic-08", "topic-04"]);
  });
  it.each(STARTER_QUESTIONS)("opens $slug from the examples page", async (question) => {
    routeTree.update({ component: Outlet });
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() }, history: createMemoryHistory({ initialEntries: ["/examples"] }) });
    await router.load();
    render(<RouterProvider router={router} />);
    fireEvent.click(await screen.findByRole("link", { name: question.text }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/topic/${question.slug}`));
    expect(router.state.matches.at(-1)?.routeId).toBe("/topic/$slug");
  });
  it("shows the new heading, its line and three closing rows", async () => {
    routeTree.update({ component: Outlet });
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() }, history: createMemoryHistory({ initialEntries: ["/examples"] }) });
    await router.load();
    render(<RouterProvider router={router} />);
    const heading = await screen.findByRole("heading", { level: 1, name: "Some questions open more than they ask." });
    const intro = heading.nextElementSibling;
    expect(intro?.textContent).toBe("Pick one that catches you. Each opens one picture, then a way to look closer. Or walk through the whole thing, step by step.");
    const walk = intro?.querySelector("a");
    expect(walk?.textContent).toBe("walk through the whole thing, step by step");
    expect(walk?.getAttribute("href")).toBe("/walk");
    expect(walk?.className).toContain("underline");
    const rows = ["Walk the whole path", "Browse the topics", "Ask a question of your own"].map((name) => screen.getByRole("link", { name }));
    expect(rows.map((row) => row.getAttribute("href"))).toEqual(["/walk", "/about#topics", "/ask"]);
    rows.forEach((row) => expect(row.querySelector("svg")).toBeInTheDocument());
    const lastQuestion = screen.getByRole("link", { name: STARTER_QUESTIONS.at(-1)!.text });
    expect(lastQuestion.compareDocumentPosition(rows[0]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
