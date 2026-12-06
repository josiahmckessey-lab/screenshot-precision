import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const mocks = vi.hoisted(() => ({ from: vi.fn(), rows: [] as { slug: string; topic_number: number; home_line: string | null }[] }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, search, params, children, ...props }: { to: string; search?: { s?: string }; params?: { slug?: string }; children: ReactNode }) =>
    <a href={`${to.replace("$slug", params?.slug ?? "")}${search?.s ? `?s=${search.s}` : ""}`} {...props}>{children}</a>,
}));
vi.mock("@/components/app/QuestionBox", () => ({ QuestionBox: ({ variant }: { variant?: string }) => <div data-testid="question-box" data-variant={variant} /> }));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: mocks.from } }));

import { WelcomeFlow } from "@/components/app/WelcomeFlow";
import { AGE_ACCEPTED_KEY, WELCOME_AGE_LINE, WELCOME_REPLAY, WELCOME_SKIP, WELCOME_YES4_HELP, WELCOME_YES4_TEXT } from "@/lib/brand";
import {
  clearWelcome, markWelcomeDone, needsWelcome, pastWelcome, readAdult, resetWelcomeMemory, validateWelcomeSearch, welcomeCommand, welcomeDone,
  WELCOME_BACK, WELCOME_BOX_STEPS, WELCOME_DONE_KEY, WELCOME_STEPS, type WelcomeStep,
} from "@/lib/welcome";

const link = (name: string) => screen.getByRole("link", { name });
const show = (step: WelcomeStep, adult: boolean | null = true) => render(<WelcomeFlow step={step} adult={adult} />);

beforeEach(() => {
  mocks.rows = [];
  mocks.from.mockReset();
  mocks.from.mockImplementation(() => {
    const query = { select: () => query, eq: () => query, order: () => Promise.resolve({ data: mocks.rows, error: null }) };
    return query;
  });
});
afterEach(() => { cleanup(); localStorage.clear(); sessionStorage.clear(); resetWelcomeMemory(); });

describe("The welcome flow", () => {
  it("shows the age line under the enter link and keeps the 18 or older answer on the device when Enter is tapped", () => {
    show("welcome", false);
    expect(screen.getByRole("heading", { name: "Welcome." })).toBeInTheDocument();
    const enter = link("Would you like to enter?");
    expect(enter).toHaveAttribute("href", "/welcome?s=invite");
    expect(WELCOME_AGE_LINE).toBe("By entering, you confirm you are 18 or older.");
    expect(enter.compareDocumentPosition(screen.getByText(WELCOME_AGE_LINE)) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(readAdult()).toBe(false);
    fireEvent.click(enter);
    expect(localStorage.getItem(AGE_ACCEPTED_KEY)).toBe("true");
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("shows only the first screen until the enter link was tapped", () => {
    show("yes3", false);
    expect(screen.getByTestId("welcome-welcome")).toBeInTheDocument();
    expect(screen.queryByTestId("welcome-yes3")).toBeNull();
  });

  it("offers Yes and No as two equal buttons on the invite", () => {
    show("invite");
    expect(screen.getByText("Are you still interested?")).toBeInTheDocument();
    expect(link("Yes")).toHaveAttribute("href", "/welcome?s=yes1");
    expect(link("No")).toHaveAttribute("href", "/welcome?s=no1");
    expect(link("Yes").className).toBe(link("No").className);
  });

  it("goes through all four yes steps in order", () => {
    show("yes1");
    expect(link("Begin with why questions")).toHaveAttribute("href", "/welcome?s=yes2");
    cleanup(); show("yes2");
    expect(screen.getByRole("heading", { name: "This is why questions matter" })).toBeInTheDocument();
    expect(link("Next")).toHaveAttribute("href", "/welcome?s=yes3");
    cleanup(); show("yes3");
    expect(link("Next")).toHaveAttribute("href", "/welcome?s=yes4");
    cleanup(); show("yes4");
    expect(screen.getByRole("heading", { name: "Now it is your turn" })).toBeInTheDocument();
    expect(link("Or look around first")).toHaveAttribute("href", "/examples");
    expect(screen.queryByRole("link", { name: "Next" })).toBeNull();
  });

  it("shows the help line and the question box in the page on the last yes step, with no focus taken", () => {
    expect(WELCOME_YES4_TEXT).toBe("What is one thing you have been wondering about lately? It can be big or small.");
    show("yes4");
    const text = screen.getByText(WELCOME_YES4_TEXT);
    const help = screen.getByText(WELCOME_YES4_HELP);
    const box = screen.getByTestId("question-box");
    expect(help.textContent).toBe("You can ask about anything people live through: habits, feelings, relationships, change, meaning, faith. If you do not know where to start, finish a sentence or tap one of these.");
    expect(box).toHaveAttribute("data-variant", "ask");
    expect(text.compareDocumentPosition(help) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(help.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(box.compareDocumentPosition(link("Or look around first")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(document.activeElement).toBe(document.body);
  });

  it("keeps the question box in the page to the two last steps", () => {
    expect(WELCOME_BOX_STEPS).toEqual(["yes4", "no4"]);
    for (const step of WELCOME_STEPS) {
      show(step);
      expect(screen.queryAllByTestId("question-box")).toHaveLength(WELCOME_BOX_STEPS.includes(step) ? 1 : 0);
      cleanup();
    }
  });

  it("goes through the no steps in order and ends on the picture openers", async () => {
    mocks.rows = [
      { slug: "topic-01", topic_number: 1, home_line: "First line" }, { slug: "topic-02", topic_number: 2, home_line: null },
      { slug: "topic-03", topic_number: 3, home_line: "Third line" }, { slug: "topic-04", topic_number: 4, home_line: " " },
      { slug: "topic-05", topic_number: 5, home_line: "Fifth line" }, { slug: "topic-06", topic_number: 6, home_line: "Sixth line" },
      { slug: "topic-07", topic_number: 7, home_line: "Seventh line" },
    ];
    show("no1");
    expect(link("Yes, I will be curious")).toHaveAttribute("href", "/welcome?s=no2");
    expect(link("Not yet")).toHaveAttribute("href", "/welcome?s=no_soft");
    expect(link("Yes, I will be curious").className).toBe(link("Not yet").className);
    cleanup(); show("no2");
    expect(link("Next")).toHaveAttribute("href", "/welcome?s=no3");
    cleanup(); show("no3");
    expect(link("Next")).toHaveAttribute("href", "/welcome?s=no4");
    cleanup(); show("no4");
    await waitFor(() => expect(screen.getAllByTestId("welcome-opener")).toHaveLength(4));
    expect(screen.getAllByTestId("welcome-opener").map((item) => item.getAttribute("href"))).toEqual(["/topic/topic-01", "/topic/topic-03", "/topic/topic-05", "/topic/topic-06"]);
    expect(link("Or look around first")).toHaveAttribute("href", "/examples");
    const openers = screen.getAllByTestId("welcome-opener");
    const own = screen.getByRole("heading", { name: "Or put your own in words" });
    const box = screen.getByTestId("question-box");
    expect(box).toHaveAttribute("data-variant", "ask");
    expect(openers[3]!.compareDocumentPosition(own) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(own.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(box.compareDocumentPosition(link("Or look around first")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole("button", { name: /box below/ })).toBeNull();
  });

  it("reaches the home from Not yet and remembers the welcome was seen", () => {
    show("no_soft");
    expect(screen.getByText("That is fine. The door stays open.")).toBeInTheDocument();
    const home = link("Look around");
    expect(home).toHaveAttribute("href", "/");
    expect(welcomeDone()).toBe(false);
    fireEvent.click(home);
    expect(localStorage.getItem(WELCOME_DONE_KEY)).toBe("done");
  });

  it("reaches the home from Skip and remembers the welcome was seen", () => {
    show("yes1");
    const skip = link(WELCOME_SKIP);
    expect(skip).toHaveAttribute("href", "/");
    fireEvent.click(skip);
    expect(localStorage.getItem(WELCOME_DONE_KEY)).toBe("done");
  });

  it("has a Back link on every step after the first", () => {
    for (const step of WELCOME_STEPS) {
      show(step);
      const back = WELCOME_BACK[step];
      if (back) expect(link("Back")).toHaveAttribute("href", `/welcome?s=${back}`);
      else expect(screen.queryByRole("link", { name: "Back" })).toBeNull();
      cleanup();
    }
  });

  it("stores nothing about Yes or No", () => {
    show("invite");
    fireEvent.click(link("Yes"));
    fireEvent.click(link("No"));
    cleanup(); show("no1");
    fireEvent.click(link("Yes, I will be curious"));
    fireEvent.click(link("Not yet"));
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(mocks.from).not.toHaveBeenCalled();
  });
});

describe("Remembering the welcome", () => {
  it("sends a first visit to the welcome and skips it on return once the key says done", () => {
    expect(needsWelcome("/", false, false)).toBe(true);
    expect(needsWelcome("/about", false, false)).toBe(true);
    expect(needsWelcome("/", true, false)).toBe(true);
    localStorage.setItem(WELCOME_DONE_KEY, "done");
    expect(needsWelcome("/", true, welcomeDone())).toBe(false);
    expect(needsWelcome("/about", true, false)).toBe(false);
    expect(needsWelcome("/safety", false, false)).toBe(false);
    expect(needsWelcome("/welcome", false, false)).toBe(false);
  });

  it.each([["a typed question", "/ideas"], ["a typed question that fits one topic", "/topic/topic-04"], ["a picture opener", "/topic/topic-01"], ["the explore link", "/examples"]])(
    "Home goes to the home, not the welcome, after leaving by %s", (_name, path) => {
      expect(needsWelcome("/", true, welcomeDone())).toBe(true);
      // The root route marks the welcome as seen on any such page.
      expect(pastWelcome(path, true)).toBe(true);
      markWelcomeDone();
      expect(needsWelcome("/", true, welcomeDone())).toBe(false);
    });

  it("does not count the home, the welcome or the safety page as past the welcome, or any page before the 18 or older answer", () => {
    for (const path of ["/", "/welcome", "/safety"]) expect(pastWelcome(path, true)).toBe(false);
    expect(pastWelcome("/examples", false)).toBe(false);
    expect(needsWelcome("/", true, false)).toBe(true);
  });

  it("clears the key for the replay link", () => {
    expect(WELCOME_REPLAY).toBe("Replay the welcome");
    localStorage.setItem(WELCOME_DONE_KEY, "done");
    clearWelcome();
    expect(localStorage.getItem(WELCOME_DONE_KEY)).toBeNull();
    expect(needsWelcome("/", true, welcomeDone())).toBe(true);
  });

  it("reads the step from the address and falls back to the first screen", () => {
    expect(validateWelcomeSearch({ s: "no_soft" })).toEqual({ s: "no_soft" });
    expect(validateWelcomeSearch({ s: "other" })).toEqual({ s: "welcome" });
    expect(validateWelcomeSearch({})).toEqual({ s: "welcome" });
  });

  it("knows the two typed commands", () => {
    expect(welcomeCommand("skip")).toBe("home");
    expect(welcomeCommand(" Skip this! ")).toBe("home");
    expect(welcomeCommand("Sources")).toBe("sources");
    expect(welcomeCommand("skip the hard part of life")).toBeNull();
  });
});
