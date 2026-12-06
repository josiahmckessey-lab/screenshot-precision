import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";

const router = vi.hoisted(() => ({ pathname: "/" }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ to, hash, search, children, ...props }: { to: string; hash?: string; search?: { s?: string }; children: ReactNode; "aria-label"?: string }) =>
    <a href={`${to}${search?.s ? `?s=${search.s}` : ""}${hash ? `#${hash}` : ""}`} {...props}>{children}</a>,
  useLocation: (options?: { select: (l: { pathname: string }) => unknown }) => options ? options.select({ pathname: router.pathname }) : { pathname: router.pathname },
}));
vi.mock("@/components/app/BackButton", () => ({ BackButton: () => null }));

import { AppShell } from "@/components/app/AppShell";
import { WELCOME_DONE_KEY } from "@/lib/welcome";

afterEach(() => { cleanup(); router.pathname = "/"; localStorage.clear(); vi.restoreAllMocks(); });

const openMenu = () => { fireEvent.click(screen.getByRole("button", { name: "Menu" })); return screen.getByTestId("app-menu"); };

describe("The top bar", () => {
  it.each(["/about", "/ideas", "/walk", "/topic/topic-10"])("%s keeps the linked lamp mark, then the help link and the menu button", (path) => {
    router.pathname = path;
    render(<AppShell><p>Page</p></AppShell>);
    const header = screen.getByRole("banner");
    expect(header.textContent).toBe("Need help now");
    const lamp = within(header).getByRole("link", { name: "The Gift home" });
    expect(lamp).toHaveAttribute("href", "/home");
    expect(lamp.querySelector("svg")).toBeInTheDocument();
    const help = within(header).getByRole("button", { name: "Need help now" });
    const menu = within(header).getByRole("button", { name: "Menu" });
    expect(menu.className).toContain("size-11");
    expect(menu.querySelector("svg")).toBeInTheDocument();
    expect(lamp.compareDocumentPosition(help) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(help.compareDocumentPosition(menu) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Back to home" })).toBeNull();
  });

  it("home has neither brand text nor a lamp mark in the top bar, only the help link and the menu", () => {
    router.pathname = "/home";
    render(<AppShell><p>Page</p></AppShell>);
    const header = screen.getByRole("banner");
    expect(header.textContent).toBe("Need help now");
    expect(within(header).queryByRole("link")).toBeNull();
    expect(within(header).getByRole("button", { name: "Menu" })).toBeInTheDocument();
  });

  it.each(["/home", "/questions", "/topic/topic-10", "/welcome", "/ask", "/topic/topic-10/more/1"])("%s has Need help now once, in the top bar, and it opens the crisis help", (path) => {
    router.pathname = path;
    vi.spyOn(window.history, "pushState").mockImplementation(() => {});
    render(<AppShell hideMenu={path === "/welcome"}><p>Page</p></AppShell>);
    expect(screen.getAllByRole("button", { name: "Need help now" })).toHaveLength(1);
    fireEvent.click(within(screen.getByRole("banner")).getByRole("button", { name: "Need help now" }));
    expect(within(screen.getByRole("dialog", { name: "Crisis help" })).getByRole("link", { name: "Call 988" })).toHaveAttribute("href", "tel:988");
  });

  it("the blank screen shown before the welcome has no help link, menu or footer", () => {
    router.pathname = "/about";
    render(<AppShell hideBack bare>{null}</AppShell>);
    expect(screen.queryByRole("contentinfo")).toBeNull();
    expect(screen.queryByRole("button", { name: "Need help now" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Menu" })).toBeNull();
  });

  it("the first welcome screen keeps the help link and has no menu yet", () => {
    router.pathname = "/welcome";
    render(<AppShell hideBack hideMenu><p>Welcome</p></AppShell>);
    expect(within(screen.getByRole("banner")).getByRole("button", { name: "Need help now" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Menu" })).toBeNull();
    expect(screen.queryByRole("link", { name: "About" })).toBeNull();
  });

  it.each(["/home", "/questions", "/about", "/topic/topic-10", "/privacy"])("%s has no footer, footer links or care line", (path) => {
    router.pathname = path;
    render(<AppShell><p>Page</p></AppShell>);
    expect(screen.queryByRole("contentinfo")).toBeNull();
    for (const name of ["About", "Privacy", "Sources", "Find a guide"]) expect(screen.queryByRole("link", { name })).toBeNull();
    expect(screen.queryByRole("button", { name: "Crisis help" })).toBeNull();
    expect(screen.queryByText("This library is not professional care or crisis care.")).toBeNull();
  });
});

describe("The menu", () => {
  it("opens from the three bars button and lists every item in order, each going to the right place", () => {
    router.pathname = "/about";
    render(<AppShell><p>Page</p></AppShell>);
    expect(screen.queryByTestId("app-menu")).toBeNull();
    const sheet = openMenu();
    expect(sheet).toHaveAttribute("role", "dialog");
    expect(within(sheet).getAllByRole("link").map((item) => [item.textContent, item.getAttribute("href")])).toEqual([
      ["Home", "/home"], ["The questions", "/questions"], ["Ask a question", "/ask"], ["Explore questions", "/examples"], ["How this works", "/how"], ["Why am I here?", "/why"],
      ["Browse the topics", "/about#topics"],
      ["Sources", "/references"], ["Contact a guide", "/guide"], ["About", "/about"],
      ["Privacy", "/privacy"], ["Replay the welcome", "/welcome?s=welcome"],
    ]);
    within(sheet).getAllByRole("link").forEach((item) => expect(item.className).toContain("min-h-12"));
    const help = within(sheet).getByRole("button", { name: "Need help now" });
    expect(within(sheet).getByRole("link", { name: "Replay the welcome" }).compareDocumentPosition(help) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(help.parentElement?.className).toContain("border-t");
  });

  it("closes from the close button, from Escape and when an item is tapped", async () => {
    router.pathname = "/about";
    render(<AppShell><p>Page</p></AppShell>);
    fireEvent.click(within(openMenu()).getByRole("button", { name: "Close menu" }));
    await waitFor(() => expect(screen.queryByTestId("app-menu")).toBeNull());
    fireEvent.keyDown(openMenu(), { key: "Escape" });
    await waitFor(() => expect(screen.queryByTestId("app-menu")).toBeNull());
    const privacy = within(openMenu()).getByRole("link", { name: "Privacy" });
    privacy.addEventListener("click", (event) => event.preventDefault());
    fireEvent.click(privacy);
    await waitFor(() => expect(screen.queryByTestId("app-menu")).toBeNull());
  });

  it("keeps focus inside the open sheet", async () => {
    router.pathname = "/about";
    const user = userEvent.setup();
    render(<AppShell><p>Page</p></AppShell>);
    await user.click(screen.getByRole("button", { name: "Menu" }));
    const sheet = screen.getByTestId("app-menu");
    await waitFor(() => expect(sheet.contains(document.activeElement)).toBe(true));
    // More tab presses than the sheet has controls: focus must wrap around and never reach the page behind.
    for (let press = 0; press < 14; press += 1) {
      await user.tab();
      expect(sheet.contains(document.activeElement)).toBe(true);
    }
    await user.tab({ shift: true });
    expect(sheet.contains(document.activeElement)).toBe(true);
  });

  it("clears the welcome key from Replay the welcome", () => {
    router.pathname = "/about";
    localStorage.setItem(WELCOME_DONE_KEY, "done");
    render(<AppShell><p>Page</p></AppShell>);
    const replay = within(openMenu()).getByRole("link", { name: "Replay the welcome" });
    replay.addEventListener("click", (event) => event.preventDefault());
    fireEvent.click(replay);
    expect(localStorage.getItem(WELCOME_DONE_KEY)).toBeNull();
  });

  it("opens the same crisis help from Need help now at the bottom, which leads to the safety page", async () => {
    router.pathname = "/about";
    vi.spyOn(window.history, "pushState").mockImplementation(() => {});
    render(<AppShell><p>Page</p></AppShell>);
    fireEvent.click(within(openMenu()).getByRole("button", { name: "Need help now" }));
    const dialog = await screen.findByRole("dialog", { name: "Crisis help" });
    expect(within(dialog).getByRole("link", { name: "Safety page" })).toHaveAttribute("href", "/safety");
    await waitFor(() => expect(screen.queryByTestId("app-menu")).toBeNull());
  });
});
