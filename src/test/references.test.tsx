import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { createMemoryHistory, createRouter, Outlet, RouterProvider } from "@tanstack/react-router";
import { QueryClient } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { routeTree } from "@/routeTree.gen";
import { QUESTION_IDEAS_HEADING, REFERENCES_INTRO, REFERENCES_LABELS_NOTE } from "@/lib/brand";
import { ABOUT_PARAGRAPHS } from "@/content/about";
import { groupReferences, hashTopic, sourceParts } from "@/lib/references";

const pages = [{ topic_number: 2, title: "Second topic" }, { topic_number: 1, title: "First topic" }];
const rows = [
  { topic_number: 2, position: 2, claim: "Later claim", label: "Contested", source: "Plain source (2001)" },
  { topic_number: 2, position: 1, claim: "Fear of the unknown", label: "Supported", source: 'Carleton (2016), "One fear" *Journal of <b>Anxiety</b> Disorders*, vol. 3' },
  { topic_number: 1, position: 1, claim: "First claim", label: "Established", source: "Someone (1990), *A Book*" },
];
vi.mock("@/integrations/supabase/client", () => {
  const chain = (table: string) => {
    const data = table === "library_pages" ? pages : table === "library_references" ? rows : [];
    const builder: Record<string, unknown> = { then: (done: (value: unknown) => unknown) => Promise.resolve({ data, error: null }).then(done) };
    for (const name of ["select", "eq", "in", "order"]) builder[name] = () => builder;
    return builder;
  };
  return { supabase: { from: chain } };
});
afterEach(cleanup);

async function open(path: string) {
  routeTree.update({ component: Outlet });
  const router = createRouter({ routeTree, context: { queryClient: new QueryClient() }, history: createMemoryHistory({ initialEntries: [path] }) });
  await router.load();
  render(<RouterProvider router={router} />);
  return router;
}

describe("Source helpers", () => {
  it("splits text between single asterisks into italic parts", () => {
    expect(sourceParts("A (2016), *Journal* and *Book*.")).toEqual([
      { text: "A (2016), ", italic: false }, { text: "Journal", italic: true }, { text: " and ", italic: false },
      { text: "Book", italic: true }, { text: ".", italic: false },
    ]);
    expect(sourceParts("No marks here")).toEqual([{ text: "No marks here", italic: false }]);
  });
  it("groups by topic in topic order with sources in stored order", () => {
    const groups = groupReferences(pages, rows);
    expect(groups.map((group) => [group.topic_number, group.sources.map((row) => row.claim)])).toEqual([
      [1, ["First claim"]], [2, ["Fear of the unknown", "Later claim"]],
    ]);
  });
  it("keeps a source whose published title holds an otherwise unused word", () => {
    const row = { topic_number: 1, position: 3, claim: "A claim", label: "Supported", source: "Craske et al. (2014), *Behaviour Research and Therapy*" };
    expect(groupReferences(pages, [row])[0]?.sources).toEqual([row]);
  });
  it("reads the topic number from a hash", () => {
    expect([hashTopic("#topic-12"), hashTopic("topic-3"), hashTopic("#part-2"), hashTopic("")]).toEqual([12, 3, null, null]);
  });
});

describe("The references page", () => {
  it("shows the heading, both notes and one closed section per topic", async () => {
    await open("/references");
    expect(await screen.findByRole("heading", { level: 1, name: "Where this comes from" })).toBeInTheDocument();
    expect(screen.getByText(REFERENCES_INTRO)).toBeInTheDocument();
    expect(screen.getByText(REFERENCES_LABELS_NOTE)).toBeInTheDocument();
    for (const word of ["Established means", "Supported means", "Contested means", "Model synthesis means"]) expect(REFERENCES_LABELS_NOTE).toContain(word);
    const buttons = [screen.getByRole("button", { name: "1. First topic" }), screen.getByRole("button", { name: "2. Second topic" })];
    expect(buttons.map((button) => button.getAttribute("aria-expanded"))).toEqual(["false", "false"]);
    expect(buttons[0]!.compareDocumentPosition(buttons[1]!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(document.getElementById("topic-1")).toContainElement(buttons[0]!);
    expect(document.getElementById("topic-2")).toContainElement(buttons[1]!);
    expect(screen.queryByText("First claim")).toBeNull();
  });
  it("opens the section named by the hash and renders asterisks as italics without raw markup", async () => {
    await open("/references#topic-2");
    const button = await screen.findByRole("button", { name: "2. Second topic" });
    expect(button).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "1. First topic" })).toHaveAttribute("aria-expanded", "false");
    const section = within(document.getElementById("topic-2")!);
    const items = section.getAllByRole("listitem");
    expect(items.map((item) => item.querySelector("span")?.textContent)).toEqual(["Fear of the unknown", "Later claim"]);
    expect(within(items[0]!).getByText("Supported")).toBeInTheDocument();
    const italic = items[0]!.querySelector("em");
    expect(italic?.textContent).toBe("Journal of <b>Anxiety</b> Disorders");
    expect(items[0]!.querySelector("b")).toBeNull();
    expect(items[0]!.textContent).not.toContain("*");
    expect(items[0]!.textContent).toContain('Carleton (2016), "One fear" ');
    expect(screen.queryByText("First claim")).toBeNull();
  });
  it("is linked from the menu and from About", async () => {
    await open("/about");
    await screen.findByRole("heading", { level: 1, name: "About" });
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    expect(within(screen.getByTestId("app-menu")).getByRole("link", { name: "Sources" })).toHaveAttribute("href", "/references");
    fireEvent.keyDown(screen.getByTestId("app-menu"), { key: "Escape" });
    expect(within(screen.getByRole("main")).getByRole("link", { name: "Where this comes from" })).toHaveAttribute("href", "/references");
  });
});

describe("Wording that names the model", () => {
  it("says whose model it is", () => {
    expect(QUESTION_IDEAS_HEADING).toBe("Ideas from this library's model that relate");
    const text = ABOUT_PARAGRAPHS.join(" ");
    expect(text).toContain("This library's model is built for that ordinary, ongoing stretch");
    expect(text).toContain("This library's model is held as an advisor, never a judge. When a model and a person disagree");
    expect(text).not.toMatch(/\bthe model\b/i);
  });
});
