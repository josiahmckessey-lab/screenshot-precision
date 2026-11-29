import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const mocks = vi.hoisted(() => ({ pick: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => mocks.pick }));
vi.mock("@/lib/next-doors.functions", () => ({ pick_next_doors: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, params, search, hash, children, ...props }: { to: string; params?: { slug: string }; search?: Record<string, unknown>; hash?: string; children: ReactNode }) => {
    const query = new URLSearchParams(Object.entries(search ?? {}).map(([key, value]) => [key, String(value)])).toString();
    return <a href={`${to.replace("$slug", params?.slug ?? "")}${query ? `?${query}` : ""}${hash ? `#${hash}` : ""}`} {...props}>{children}</a>;
  },
}));
vi.mock("streamdown", () => ({ Streamdown: ({ children, className }: { children: ReactNode; className?: string }) => <div className={className}>{children}</div> }));

import { SceneFlow } from "@/components/app/SceneFlow";
import { RelateCard } from "@/components/app/RelateCard";
import { getFollowTarget } from "@/lib/follow-target";
import type { RelateNote } from "@/lib/relate";
import { SCENE_LANDED, SCENE_NEXT_CAPTION } from "@/lib/brand";
import { buildLenses, type LensRow, type PageRow, type SceneData } from "@/lib/scene";
import { addTrail, readTrail, TRAIL_KEY } from "@/lib/trail";

const topic = {
  slug: "topic-09", title: "Topic nine", picture: "A runner keeps the worn shoes.", sentence: "Letting go can feel like admitting it was for nothing.",
  level1: "Level one text", level2: "Level two text", level3: "Level three text", try_text: "Name one strength.",
};
const pages: PageRow[] = [
  { topic_number: 9, slug: "topic-09", title: "Topic nine", home_line: "Nine line" },
  { topic_number: 6, slug: "topic-06", title: "Topic six", home_line: "Six line" },
  { topic_number: 8, slug: "topic-08", title: "Topic eight", home_line: "Eight line" },
  { topic_number: 10, slug: "topic-10", title: "Topic ten", home_line: "Ten line" },
  { topic_number: 1, slug: "topic-01", title: "Topic one", home_line: "One line" },
];
const rows: LensRow[] = [
  { topic_number: 9, lens: "mind", line: "Psychology line", sure_label: "Supported", ref_keys: ["Park 2010", "Festinger 1957"] },
  { topic_number: 9, lens: "growth", line: "Growth line", sure_label: "Model synthesis", ref_keys: ["Tedeschi and Calhoun 2004"] },
  { topic_number: 6, lens: "brain", line: "Six brain", sure_label: "Established", ref_keys: ["Park 2010", "Other 2001"] },
  { topic_number: 6, lens: "mind", line: "Six mind", sure_label: "Established", ref_keys: ["Festinger 1957"] },
  { topic_number: 8, lens: "mind", line: "Eight mind", sure_label: "Contested", ref_keys: ["Unshared 1999"] },
];
const scene: SceneData = {
  topic_number: 9, views: ["First view", "Second view", "Third view"], lenses: buildLenses(9, rows, pages),
  doors: [10, 6, 8, 1].map((n) => ({ topic_number: n, slug: pages.find((p) => p.topic_number === n)!.slug, home_line: pages.find((p) => p.topic_number === n)!.home_line })),
};

beforeEach(() => { sessionStorage.clear(); mocks.pick.mockReset(); mocks.pick.mockResolvedValue({ picked: [8, 10], ai: true }); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

const press = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const wholePage = () => expect(screen.getByRole("link", { name: "Read the whole page" })).toHaveAttribute("href", "/topic/topic-09?view=full");
function toReply(choice = "It adds to mine") {
  render(<SceneFlow topic={topic} scene={scene} />);
  press("Continue"); press("First view"); press(choice);
}

describe("Guided scene", () => {
  it("shows the picture first, large and in the display font, with no step back yet", () => {
    render(<SceneFlow topic={topic} scene={scene} />);
    const picture = screen.getByText(topic.picture);
    expect(picture.className).toContain("font-display");
    expect(picture.className).toContain("text-2xl");
    expect(screen.queryByText(topic.sentence)).toBeNull();
    expect(screen.queryByTestId("scene-restart")).toBeNull();
    wholePage();
  });

  it("offers the stored views plus another explanation, and any of them moves on without storing", () => {
    render(<SceneFlow topic={topic} scene={scene} />);
    press("Continue");
    expect(screen.getByText("What would you say is going on?")).toBeInTheDocument();
    expect(screen.getByText("Take any that fit, or none.")).toBeInTheDocument();
    const names = within(screen.getByTestId("scene-step-views")).getAllByRole("button").map((b) => b.textContent);
    expect(names).toEqual(["First view", "Second view", "Third view", "Another explanation"]);
    within(screen.getByTestId("scene-step-views")).getAllByRole("button").forEach((b) => expect(b.className).toContain("min-h-12"));
    wholePage();
    press("Another explanation");
    expect(screen.getByText("Here is one more angle to set beside it:", { selector: ".sr-only" })).toBeInTheDocument();
    expect(screen.getByText(topic.sentence).className).toContain("font-display");
    expect(screen.getByText("Does it add anything to yours?")).toBeInTheDocument();
    expect(sessionStorage.getItem(TRAIL_KEY)).toBeNull();
    wholePage();
    expect(screen.getByText("What would you say is going on?")).toBeInTheDocument();
  });

  it.each(SCENE_LANDED.map((c) => [c.label, c.reply, c.id] as const))("answers %s with its reply", (label, reply, id) => {
    toReply(label);
    expect(screen.getByText(reply, { selector: ".sr-only" }).parentElement?.className).toContain("font-display");
    for (const other of SCENE_LANDED.filter((c) => c.id !== id)) expect(screen.queryByText(other.reply)).toBeNull();
    expect(screen.getByText("Want to look closer?")).toBeInTheDocument();
    expect(within(screen.getByTestId("scene-step-reply")).getAllByRole("button").map((b) => b.textContent))
      .toEqual(["Why does it work like this?", "How do we know?", "What could be tried?"]);
    expect(readTrail()).toEqual([id]);
    wholePage();
  });

  it("opens level one, then level two, then the sources", async () => {
    toReply();
    press("Why does it work like this?");
    expect(screen.getByText("Level one text")).toBeInTheDocument();
    expect(screen.queryByText("Level two text")).toBeNull();
    press("Go further");
    expect(screen.getByText("Level two text")).toBeInTheDocument();
    expect(screen.queryByText("Level three text")).toBeNull();
    press("The sources");
    expect(screen.getByText("Level three text")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "The sources" })).toBeNull();
    wholePage();
    await screen.findByText("Where this could lead next");
  });

  it("shows only fields with stored lines, their label, and topics sharing a source", () => {
    toReply();
    press("How do we know?");
    expect(screen.getByText("This picture draws on a few fields. Pick one to see what it rests on.")).toBeInTheDocument();
    const chips = screen.getAllByRole("button").map((b) => b.textContent).filter((t) => ["Brain science", "Psychology", "Learning and development", "Relationships and groups", "Philosophy and ideas", "Scripture and theology"].includes(t ?? ""));
    expect(chips).toEqual(["Psychology", "Learning and development"]);
    press("Psychology");
    expect(screen.getByText("Psychology line")).toBeInTheDocument();
    expect(screen.getByText("Supported. Real research with limits.")).toBeInTheDocument();
    expect(screen.getByText("This research also sits behind")).toBeInTheDocument();
    const link = screen.getByRole("link", { name: "Topic six (Park 2010, Festinger 1957)" });
    expect(link).toHaveAttribute("href", "/topic/topic-06");
    expect(screen.queryByRole("link", { name: /Topic eight/ })).toBeNull();
    press("Learning and development");
    expect(screen.getByText("Model synthesis. A connection drawn by this library's model.")).toBeInTheDocument();
    expect(screen.queryByText("This research also sits behind")).toBeNull();
    expect(screen.queryByText("Level three text")).toBeNull();
    press("All the sources");
    expect(screen.getByText("Level three text")).toBeInTheDocument();
    expect(readTrail()).toEqual(["adds", "know", "mind", "growth"]);
    wholePage();
  });

  it("shows the small thing to try and AI ordered next pages with the caption", async () => {
    toReply("Not for me");
    press("What could be tried?");
    expect(screen.getByText(topic.try_text).className).toContain("font-display");
    await screen.findByText("Where this could lead next");
    expect(mocks.pick).toHaveBeenCalledWith({ data: { topic_number: 9, candidates: [10, 6, 8, 1], trail: ["no", "try"] } });
    const links = screen.getAllByRole("link").filter((a) => a.textContent?.endsWith(" line"));
    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([["Eight line", "/topic/topic-08"], ["Ten line", "/topic/topic-10"]]);
    expect(screen.getByText(SCENE_NEXT_CAPTION)).toBeInTheDocument();
    wholePage();
  });

  it.each([
    ["the call fails", () => mocks.pick.mockRejectedValue(new Error("down"))],
    ["the server falls back", () => mocks.pick.mockResolvedValue({ picked: [10, 6, 8], ai: false })],
    ["the reply names a page that was not offered", () => mocks.pick.mockResolvedValue({ picked: [3], ai: true })],
  ])("uses the first three stored pages without the caption when %s", async (_name, arrange) => {
    arrange();
    toReply();
    press("What could be tried?");
    await screen.findByText("Where this could lead next");
    expect(screen.getAllByRole("link").filter((a) => a.textContent?.endsWith(" line")).map((a) => a.textContent)).toEqual(["Ten line", "Six line", "Eight line"]);
    expect(screen.queryByText(SCENE_NEXT_CAPTION)).toBeNull();
  });

  it("falls back after four seconds when the call does not answer", async () => {
    vi.useFakeTimers();
    mocks.pick.mockReturnValue(new Promise(() => {}));
    toReply();
    press("What could be tried?");
    expect(screen.queryByText("Where this could lead next")).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(3999));
    expect(screen.queryByText("Where this could lead next")).toBeNull();
    await act(() => vi.advanceTimersByTimeAsync(2));
    expect(screen.getByText("Where this could lead next")).toBeInTheDocument();
    expect(screen.queryByText(SCENE_NEXT_CAPTION)).toBeNull();
  });
});

describe("Tapped choices on the device", () => {
  it("keeps only known tokens, at most twenty, and never throws", () => {
    sessionStorage.setItem(TRAIL_KEY, JSON.stringify(["adds", "typed words", 4, "faith"]));
    expect(readTrail()).toEqual(["adds", "faith"]);
    sessionStorage.setItem(TRAIL_KEY, "{broken");
    expect(readTrail()).toEqual([]);
    for (let i = 0; i < 25; i += 1) addTrail(i % 2 ? "why" : "know");
    expect(readTrail()).toHaveLength(20);
    expect(addTrail("typed words" as never)).toHaveLength(20);
    const blocked = { getItem: () => { throw new Error("blocked"); }, setItem: () => { throw new Error("blocked"); } } as unknown as Storage;
    expect(readTrail(blocked)).toEqual([]);
    expect(addTrail("why", blocked)).toEqual(["why"]);
    expect(localStorage.getItem(TRAIL_KEY)).toBeNull();
  });
});

describe("The sources link in the guided scene", () => {
  it("shows in the how do we know step and points at this topic", () => {
    toReply();
    expect(screen.queryByRole("link", { name: "Every source for this topic" })).toBeNull();
    press("How do we know?");
    expect(screen.getByRole("link", { name: "Every source for this topic" })).toHaveAttribute("href", "/references#topic-9");
  });
});

describe("Privacy wording for the guided scene", () => {
  it("adds the sentence to In short and to the device section", async () => {
    const { PRIVACY_SECTIONS } = await import("@/content/privacy");
    const sentence = "While a picture is read step by step, a short note of which choices were tapped stays on this device for the visit only. When next pages are picked, those tapped choices, and no typed words, are sent to the same AI that sorts questions.";
    expect(PRIVACY_SECTIONS.filter((section) => section.body.includes(sentence)).map((section) => section.lead)).toEqual(["In short.", "Kept on the device only."]);
  });
});

describe("Growing thread", () => {
  const order = () => Array.from(screen.getByTestId("scene-thread").children).map((el) => el.getAttribute("data-testid"));
  const reduce = (matches: boolean) => vi.spyOn(window, "matchMedia").mockImplementation((query: string) => ({ matches, media: query } as MediaQueryList));
  afterEach(() => vi.restoreAllMocks());

  it("adds each new step below the earlier ones, which stay in the page but quieter", () => {
    render(<SceneFlow topic={topic} scene={scene} />);
    expect(order()).toEqual(["scene-step-scene"]);
    press("Continue");
    expect(order()).toEqual(["scene-step-scene", "scene-step-views"]);
    expect(screen.getByText(topic.picture)).toBeInTheDocument();
    expect(screen.getByTestId("scene-step-scene").className).toContain("text-muted-foreground");
    expect(screen.getByTestId("scene-step-views").className).not.toContain("text-muted-foreground");
    expect(screen.queryByRole("button", { name: "Continue" })).toBeNull();
    press("Second view"); press("It adds to mine"); press("How do we know?");
    expect(order()).toEqual(["scene-step-scene", "scene-step-views", "scene-step-angle", "scene-step-reply", "scene-step-know"]);
    expect(screen.getByText(topic.sentence)).toBeInTheDocument();
    wholePage();
  });

  it("collapses a finished choice to one small chip and drops the buttons not chosen", () => {
    toReply("It differs from mine");
    const views = within(screen.getByTestId("scene-step-views"));
    expect(views.queryAllByRole("button")).toEqual([]);
    expect(views.getByTestId("scene-chosen")).toHaveTextContent("First view");
    expect(screen.queryByText("Second view")).toBeNull();
    const angle = within(screen.getByTestId("scene-step-angle"));
    expect(angle.getByTestId("scene-chosen")).toHaveTextContent("It differs from mine");
    expect(angle.queryAllByRole("button")).toEqual([]);
    press("What could be tried?");
    const reply = within(screen.getByTestId("scene-step-reply"));
    expect(reply.getByTestId("scene-chosen")).toHaveTextContent("What could be tried?");
    expect(reply.queryAllByRole("button")).toEqual([]);
    // The looks not opened yet are offered again under the newest step.
    expect(within(screen.getByTestId("scene-step-try")).getAllByRole("button").map((b) => b.textContent)).toEqual(["Why does it work like this?", "How do we know?"]);
  });

  it("fades new steps in, and scrolls smoothly, when motion is allowed", () => {
    reduce(false);
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    render(<SceneFlow topic={topic} scene={scene} />);
    press("Continue");
    expect(screen.getByTestId("scene-step-scene").className).not.toContain("thread-enter");
    expect(screen.getByTestId("scene-step-views").className).toContain("thread-enter");
    expect(scroll).toHaveBeenLastCalledWith({ behavior: "smooth", block: "start" });
  });

  it("shows no animation, types nothing out and scrolls at once under reduced motion", () => {
    reduce(true);
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    toReply();
    for (const step of ["views", "angle", "reply"]) expect(screen.getByTestId(`scene-step-${step}`).className).not.toContain("thread-enter");
    expect(scroll).toHaveBeenLastCalledWith({ behavior: "auto", block: "start" });
    expect(screen.getAllByTestId("typed-line").map((el) => el.textContent)).toEqual(["Here is one more angle to set beside it:", SCENE_LANDED[0].reply]);
  });

  it("types the lead in and the reply one character at a time while the whole line stays readable", async () => {
    vi.useFakeTimers();
    render(<SceneFlow topic={topic} scene={scene} />);
    press("Continue"); press("First view");
    const lead = "Here is one more angle to set beside it:";
    const typed = () => screen.getAllByTestId("typed-line").at(-1)!;
    const shown = () => typed().firstChild?.nodeType === Node.TEXT_NODE ? typed().firstChild?.textContent : "";
    expect(screen.getByText(lead, { selector: ".sr-only" })).toBeInTheDocument();
    expect(typed()).toHaveAttribute("aria-hidden", "true");
    expect(shown()).toBe("");
    await act(() => vi.advanceTimersByTimeAsync(399));
    expect(shown()).toBe("");
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(shown()).toBe("H");
    await act(() => vi.advanceTimersByTimeAsync(20 * 4));
    expect(shown()).toBe("Here ");
    await act(() => vi.advanceTimersByTimeAsync(20 * lead.length));
    expect(shown()).toBe(lead);
    // The topic sentence is not typed out.
    expect(screen.getByText(topic.sentence)).toBeInTheDocument();
    press("It adds to mine");
    expect(screen.getByText(SCENE_LANDED[0].reply, { selector: ".sr-only" })).toBeInTheDocument();
    expect(shown()).toBe("");
    // A later render does not type the earlier line again.
    expect(screen.getAllByTestId("typed-line")[0]?.firstChild?.textContent).toBe(lead);
    await act(() => vi.advanceTimersByTimeAsync(400 + 20 * SCENE_LANDED[0].reply.length));
    expect(shown()).toBe(SCENE_LANDED[0].reply);
  });

  it("clears the thread from the quiet link at its foot", () => {
    toReply();
    fireEvent.click(screen.getByRole("button", { name: "Start this picture again" }));
    expect(order()).toEqual(["scene-step-scene"]);
    expect(screen.getByRole("button", { name: "Continue" })).toBeInTheDocument();
    expect(screen.queryByTestId("scene-chosen")).toBeNull();
    wholePage();
  });
});

describe("Scene question", () => {
  it("shows the stored question when the scene has one, with the same hint and last button", () => {
    render(<SceneFlow topic={topic} scene={{ ...scene, ask_question: "What keeps the shoes on the shelf?" }} />);
    press("Continue");
    expect(screen.getByRole("heading", { level: 2, name: "What keeps the shoes on the shelf?" })).toBeInTheDocument();
    expect(screen.queryByText("What would you say is going on?")).toBeNull();
    expect(screen.getByText("Take any that fit, or none.")).toBeInTheDocument();
    expect(within(screen.getByTestId("scene-step-views")).getAllByRole("button").at(-1)).toHaveTextContent("Another explanation");
    wholePage();
  });

  it("shows the default question when the scene has none", () => {
    render(<SceneFlow topic={topic} scene={scene} />);
    press("Continue");
    expect(screen.getByRole("heading", { level: 2, name: "What would you say is going on?" })).toBeInTheDocument();
    wholePage();
  });
});

describe("Relate card in the thread and on the classic page", () => {
  const stored: RelateNote = { other: { topic_number: 6, slug: "topic-06", title: "Topic six" }, note: null, sentences: [topic.sentence, "Six sentence."], shared: ["Park 2010"], from: [] };
  const written: RelateNote = { ...stored, note: "Both pictures rest on psychology about effort.", from: [
    { topic_number: 9, line: "Psychology line", sure_label: "Supported" }, { topic_number: 6, line: "Six mind", sure_label: "Established" },
  ] };

  it("shows the AI note with its caption, what it drew from with each label, and a way to the other topic", () => {
    render(<RelateCard note={written} currentTitle="Topic nine" />);
    const card = screen.getByTestId("relate-card");
    expect(within(card).getByRole("heading", { name: "How this relates to Topic six" })).toBeInTheDocument();
    expect(within(card).getByText("Both pictures rest on psychology about effort.")).toBeInTheDocument();
    expect(within(card).getByText("Written by an AI from this library's sources.")).toBeInTheDocument();
    expect(within(card).queryByText("Six mind")).toBeNull();
    fireEvent.click(within(card).getByRole("button", { name: "See what it drew from" }));
    expect(within(card).getByText("Psychology line")).toBeInTheDocument();
    expect(within(card).getByText("Six mind")).toBeInTheDocument();
    expect(within(card).getByText("Supported")).toBeInTheDocument();
    expect(within(card).getByText("Established")).toBeInTheDocument();
    expect(within(card).getByRole("link", { name: "Open Topic six" })).toHaveAttribute("href", "/topic/topic-06");
  });

  it("shows both stored sentences and the shared names, with no AI caption, when there is no checked note", () => {
    render(<RelateCard note={stored} currentTitle="Topic nine" />);
    const card = screen.getByTestId("relate-card");
    expect(within(card).getByText(topic.sentence)).toBeInTheDocument();
    expect(within(card).getByText("Six sentence.")).toBeInTheDocument();
    expect(within(card).getByText("Park 2010")).toBeInTheDocument();
    expect(within(card).queryByText("Written by an AI from this library's sources.")).toBeNull();
    expect(within(card).queryByRole("button", { name: "See what it drew from" })).toBeNull();
    expect(within(card).getByRole("link", { name: "Open Topic six" })).toBeInTheDocument();
    cleanup();
    render(<RelateCard note={{ ...stored, shared: [] }} currentTitle="Topic nine" />);
    expect(screen.queryByText("Names both rest on")).toBeNull();
  });

  it("adds the card to the thread without closing the step being read", () => {
    render(<SceneFlow topic={topic} scene={scene} />);
    press("Continue");
    act(() => { getFollowTarget()?.relate?.(written); });
    expect(within(screen.getByTestId("scene-step-relate")).getByTestId("relate-card")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "First view" })).toBeInTheDocument();
    wholePage();
    press("First view");
    const steps = screen.getAllByTestId(/^scene-step-/).map((el) => el.getAttribute("data-testid"));
    expect(steps).toEqual(["scene-step-scene", "scene-step-views", "scene-step-relate", "scene-step-angle"]);
  });
});
