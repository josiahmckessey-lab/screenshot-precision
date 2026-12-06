import { cleanup, fireEvent, render, screen } from "@testing-library/react";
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
import { AGE_ACCEPTED_KEY, WELCOME_AGE_LINE, WELCOME_REPLAY, WELCOME_BEGIN, WELCOME_NO2_TEXT, WELCOME_SKIP, WELCOME_YES2_TEXT } from "@/lib/brand";
import {
  clearWelcome, markWelcomeDone, needsWelcome, pastWelcome, readAdult, resetWelcomeMemory, validateWelcomeSearch, welcomeCommand, welcomeDone,
  WELCOME_BACK, WELCOME_DONE_KEY, WELCOME_STEPS, type WelcomeStep,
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
    show("yes2", false);
    expect(screen.getByTestId("welcome-welcome")).toBeInTheDocument();
    expect(screen.queryByTestId("welcome-yes2")).toBeNull();
  });

  it("offers Yes and No as two equal buttons on the invite", () => {
    show("invite");
    expect(screen.getByText("Are you still interested?")).toBeInTheDocument();
    expect(link("Yes")).toHaveAttribute("href", "/welcome?s=yes1");
    expect(link("No")).toHaveAttribute("href", "/welcome?s=no1");
    expect(link("Yes").className).toBe(link("No").className);
  });

  it("has only the shortened steps, and old step names fall back to the first screen", () => {
    expect([...WELCOME_STEPS]).toEqual(["welcome", "invite", "yes1", "yes2", "no1", "no_soft", "no2"]);
    for (const old of ["yes3", "yes4", "no3", "no4"]) expect(validateWelcomeSearch({ s: old })).toEqual({ s: "welcome" });
  });

  it("runs the yes path as invite, yes1, yes2, then the questions page", () => {
    show("invite");
    expect(link("Yes")).toHaveAttribute("href", "/welcome?s=yes1");
    cleanup(); show("yes1");
    expect(link("Begin with why questions")).toHaveAttribute("href", "/welcome?s=yes2");
    cleanup(); show("yes2");
    expect(screen.getByRole("heading", { name: "This is why questions matter" })).toBeInTheDocument();
    expect(WELCOME_YES2_TEXT).toBe("Socrates asked questions in the market in Athens, and Plato wrote them down. David looked up at the night sky and asked, 'What is man, that you are mindful of him?' You ask them too, without noticing. Should I open Instagram, or another app? A question is how a thought starts moving.");
    expect(screen.getByText(WELCOME_YES2_TEXT)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Next" })).toBeNull();
    const begin = link(WELCOME_BEGIN);
    expect(begin).toHaveAttribute("href", "/questions");
    expect(welcomeDone()).toBe(false);
    sessionStorage.setItem("gift-path-v1", JSON.stringify({ order: [11, 17], seen: [11], taps: [], limit: 5, rest: false }));
    fireEvent.click(begin);
    expect(localStorage.getItem(WELCOME_DONE_KEY)).toBe("done");
    expect(sessionStorage.getItem("gift-path-v1")).toBeNull();
  });

  it("runs the no path as no1, no2, then the questions page", () => {
    show("invite");
    expect(link("No")).toHaveAttribute("href", "/welcome?s=no1");
    cleanup(); show("no1");
    expect(link("Yes, I will be curious")).toHaveAttribute("href", "/welcome?s=no2");
    expect(link("Not yet")).toHaveAttribute("href", "/welcome?s=no_soft");
    expect(link("Yes, I will be curious").className).toBe(link("Not yet").className);
    cleanup(); show("no2");
    expect(screen.getByRole("heading", { name: "What curiosity looks like" })).toBeInTheDocument();
    expect(WELCOME_NO2_TEXT).toBe("A child turns a clock over to see what is inside. You notice that a song from years ago still gives you a feeling. Nobody said they needed help. They just looked closer. Curiosity is a question that has not been spoken yet.");
    expect(screen.getByText(WELCOME_NO2_TEXT)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Next" })).toBeNull();
    const begin = link("Begin");
    expect(begin).toHaveAttribute("href", "/questions");
    fireEvent.click(begin);
    expect(localStorage.getItem(WELCOME_DONE_KEY)).toBe("done");
    expect(mocks.from).not.toHaveBeenCalled();
  });

  it("holds no question box and no picture openers on any step", () => {
    for (const step of WELCOME_STEPS) {
      show(step);
      expect(screen.queryAllByTestId("question-box")).toHaveLength(0);
      expect(screen.queryAllByTestId("welcome-opener")).toHaveLength(0);
      cleanup();
    }
  });

  it("reaches the home from Not yet and remembers the welcome was seen", () => {
    show("no_soft");
    expect(screen.getByText("That is fine. The door stays open.")).toBeInTheDocument();
    const home = link("Look around");
    expect(home).toHaveAttribute("href", "/home");
    expect(welcomeDone()).toBe(false);
    fireEvent.click(home);
    expect(localStorage.getItem(WELCOME_DONE_KEY)).toBe("done");
  });

  it("reaches the home from Skip and remembers the welcome was seen", () => {
    show("yes1");
    const skip = link(WELCOME_SKIP);
    expect(skip).toHaveAttribute("href", "/home");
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
