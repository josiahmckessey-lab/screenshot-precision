import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUp } from "lucide-react";

import { CrisisPanel } from "@/components/app/CrisisHelp";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { sanitizeNote } from "@/lib/acknowledge";
import type { LensKey } from "@/lib/acknowledge";
import { FOLLOW_NONE, FOLLOW_OTHER_IDEAS, FOLLOW_PLACEHOLDER, FOLLOW_SEND, QUESTION_CRISIS_TEXT, QUESTION_FINDING, WELCOME_BAR_PLACEHOLDER, followBanner, followUnderstood, relateHeading } from "@/lib/brand";
import { checkFollowReply, FOLLOW_CHIP_MS, FOLLOW_COLLAPSED_PATHS, FOLLOW_HIDDEN_PATHS, FOLLOW_MAX_CHARS, followLabel, followQuote, ruleIntent, type FollowAction, type FollowReply } from "@/lib/follow-along";
import { route_follow } from "@/lib/follow-along.functions";
import { clearFollowChip, getFollowTarget, readFollowChip, setFollowBanner, setFollowChip, takeFollowBanner, type FollowBannerData } from "@/lib/follow-target";
import { markIdeasFresh, saveIdeas, type IdeasResult } from "@/lib/ideas-session";
import { sanitizeMatches, sanitizeSayings } from "@/lib/match-topics";
import { match_topics } from "@/lib/match-topics.functions";
import { canSend, hasCrisisPhrase } from "@/lib/question-match";
import { FOLLOW_INPUT_ID, markWelcomeDone, readAdult, welcomeCommand, WELCOME_EVENT } from "@/lib/welcome";

const BAR_HEIGHT_VAR = "--follow-bar";

export function FollowBox({ hidden = false }: { hidden?: boolean }) {
  const pathname = useLocation({ select: (location) => location.pathname });
  // Read after the page is live: the 18 or older answer exists only on the device.
  const [adult, setAdult] = useState(false);
  useEffect(() => {
    const read = () => setAdult(readAdult());
    read();
    window.addEventListener(WELCOME_EVENT, read);
    return () => window.removeEventListener(WELCOME_EVENT, read);
  }, []);
  if (hidden || !adult || FOLLOW_HIDDEN_PATHS.includes(pathname)) return null;
  return <FollowBar key={pathname} pathname={pathname} collapsed={FOLLOW_COLLAPSED_PATHS.includes(pathname)} />;
}

function FollowBar({ pathname, collapsed }: { pathname: string; collapsed: boolean }) {
  // The typed line lives here only. It is never put in device storage by this box.
  const [text, setText] = useState("");
  const [open, setOpen] = useState(!collapsed);
  const [busy, setBusy] = useState(false);
  const [crisis, setCrisis] = useState(false);
  const [none, setNone] = useState(false);
  const [chip, setChip] = useState<string | null>(null);
  const [lift, setLift] = useState(0);
  const bar = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const lastCall = useRef<number | null>(null);
  const sending = useRef(false);
  const route = useServerFn(route_follow);
  const sort = useServerFn(match_topics);
  const navigate = useNavigate();
  const hint = pathname === "/welcome" ? WELCOME_BAR_PLACEHOLDER : FOLLOW_PLACEHOLDER;

  // The label is kept in memory with its end time, so it carries over to the page a line leads to.
  useEffect(() => { const carried = readFollowChip(); if (carried) setChip(carried.label); }, []);
  useEffect(() => {
    if (!chip) return;
    const id = setTimeout(() => setChip(null), readFollowChip()?.left ?? 0);
    return () => clearTimeout(id);
  }, [chip]);
  function label(text: string) { setFollowChip(text, FOLLOW_CHIP_MS); setChip(text); }

  // The page keeps as much room at its foot as the bar takes, so the footer is never covered.
  useEffect(() => {
    const el = bar.current;
    if (!open || !el) return;
    const root = document.documentElement;
    const measure = () => root.style.setProperty(BAR_HEIGHT_VAR, `${Math.ceil(el.getBoundingClientRect().height)}px`);
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(el);
    return () => { observer?.disconnect(); root.style.removeProperty(BAR_HEIGHT_VAR); };
  }, [open]);

  // Stay above the on screen keyboard where the browser reports its size.
  useEffect(() => {
    const view = window.visualViewport;
    if (!open || !view) return;
    const place = () => setLift(Math.max(0, Math.round(window.innerHeight - view.height - view.offsetTop)));
    place();
    view.addEventListener("resize", place);
    view.addEventListener("scroll", place);
    return () => { view.removeEventListener("resize", place); view.removeEventListener("scroll", place); };
  }, [open]);

  function perform(intent: FollowAction, lens?: LensKey) {
    const target = getFollowTarget();
    if (!target) { setNone(true); return; }
    target.act(intent, lens);
    label(followUnderstood(followLabel(intent, lens)));
    setText("");
  }

  async function different(line: string) {
    const result = await sort({ data: { text: line } }).catch(() => null);
    const matches = result?.ok ? sanitizeMatches(result.matches) : [];
    const best = matches[0];
    // A reached cap or a failed sort: nothing more is tried.
    if (!result || best === undefined) { setNone(true); return; }
    if (result.crisis) { setCrisis(true); return; }
    if (getFollowTarget()?.topicNumber === best) { perform("deeper"); return; }
    const understood = followUnderstood(followLabel("new"));
    const fit = result.fit === "close" ? "close" : "loose";
    const ideas: IdeasResult = { text: line, matches, crisis: false, note: sanitizeNote(result.note), sayings: sanitizeSayings(result.sayings, result.matches), fit };
    // A close fit, or a single idea: straight to the best topic. The other ideas ride along in memory for the banner link.
    if (fit === "close" || matches.length === 1) {
      const page = await supabase.from("library_pages").select("slug,title").eq("topic_number", best).eq("status", "active").maybeSingle();
      if (page.error || !page.data) { setNone(true); return; }
      setFollowBanner({ slug: page.data.slug, title: page.data.title, text: line, ...(matches.length > 1 ? { ideas } : {}) });
      label(understood);
      setText("");
      await navigate({ to: "/topic/$slug", params: { slug: page.data.slug } });
      return;
    }
    // A loose fit with several ideas: the results screen, as the main question box does, without saving the question.
    saveIdeas(sessionStorage, ideas);
    markIdeasFresh(sessionStorage);
    setText("");
    if (pathname === "/ideas") { window.location.reload(); return; }
    label(understood);
    await navigate({ to: "/ideas" });
  }

  async function send() {
    const line = text.trim().slice(0, FOLLOW_MAX_CHARS);
    if (!line || sending.current) return;
    setNone(false);
    clearFollowChip();
    setChip(null);
    // Safety first, on the device. Nothing is sent for such a line.
    if (hasCrisisPhrase(line)) { setCrisis(true); return; }
    setCrisis(false);
    // The welcome screens take two plain commands, and send anything else to the sorter as a new question.
    const welcome = pathname === "/welcome";
    const command = welcome ? welcomeCommand(line) : null;
    if (command === "home") { setText(""); markWelcomeDone(); await navigate({ to: "/home" }); return; }
    if (command === "sources") { setText(""); await navigate({ to: "/references" }); return; }
    const intents = getFollowTarget()?.intents ?? [];
    const rule = ruleIntent(line);
    if (rule && intents.includes(rule.intent)) { perform(rule.intent, rule.lens); return; }
    if (!canSend(lastCall.current, Date.now())) return;
    lastCall.current = Date.now();
    sending.current = true;
    setBusy(true);
    try {
      if (welcome) { await different(line); return; }
      const raw: unknown = await route({ data: { text: line, topic_number: getFollowTarget()?.topicNumber ?? null, intents } }).catch(() => null);
      const reply: FollowReply = checkFollowReply(raw, intents, getFollowTarget()?.topicNumber ?? null);
      if (reply.capped || reply.intent === "none") setNone(true);
      else if (reply.intent === "guide") { setText(""); await navigate({ to: "/guide" }); }
      else if (reply.intent === "new") await different(line);
      else if (reply.intent === "relate") {
        const target = getFollowTarget();
        if (!reply.relate || !target?.relate) await different(line);
        else {
          target.relate(reply.relate);
          label(followUnderstood(relateHeading(reply.relate.other.title)));
          setText("");
        }
      }
      else perform(reply.intent, reply.lens);
    } catch {
      setNone(true);
    } finally {
      sending.current = false;
      setBusy(false);
    }
  }

  if (!open) {
    return <button type="button" data-testid="follow-collapsed" onClick={() => setOpen(true)}
      className="mt-6 inline-flex min-h-11 items-center self-start text-left text-sm text-muted-foreground underline underline-offset-4">{FOLLOW_PLACEHOLDER}</button>;
  }

  return <div ref={bar} data-testid="follow-box" style={{ bottom: lift }}
    className="fixed inset-x-0 z-40 border-t border-border bg-background/95 backdrop-blur-sm">
    <div className="mx-auto w-full max-w-xl space-y-2 px-6 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-2.5">
      {crisis && <div className="max-h-[55dvh] overflow-y-auto"><CrisisPanel text={QUESTION_CRISIS_TEXT} /></div>}
      {none && <p role="status" data-testid="follow-none" className="text-sm leading-relaxed text-muted-foreground">
        {FOLLOW_NONE[0]}<Link to="/examples" className="underline underline-offset-4">{FOLLOW_NONE[1]}</Link>{FOLLOW_NONE[2]}
        <Link to="/ask" className="underline underline-offset-4">{FOLLOW_NONE[3]}</Link>{FOLLOW_NONE[4]}
      </p>}
      {busy && <p role="status" className="text-sm text-muted-foreground">{QUESTION_FINDING}</p>}
      {chip && <p role="status" data-testid="follow-chip"
        className="follow-chip-fade inline-flex w-fit rounded-full border border-border px-3 py-1 text-sm text-muted-foreground">{chip}</p>}
      <div className="flex items-center gap-2">
        <input ref={input} id={FOLLOW_INPUT_ID} type="text" value={text} maxLength={FOLLOW_MAX_CHARS} enterKeyHint="send" autoComplete="off"
          autoFocus={collapsed} aria-label={hint} placeholder={hint}
          onChange={(event) => setText(event.target.value)}
          onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void send(); } }}
          className="h-11 min-w-0 flex-1 rounded-full border border-input bg-background px-4 text-base placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring" />
        <Button type="button" size="icon" variant={text.trim() ? "calm" : "secondary"} aria-label={FOLLOW_SEND} onClick={() => void send()}
          disabled={!text.trim() || busy} className="size-11 shrink-0 rounded-full [&_svg]:size-5"><ArrowUp aria-hidden="true" /></Button>
      </div>
    </div>
  </div>;
}

/** Shown at the top of a topic reached from the box: where the line landed, with the reader's own words. */
export function FollowBanner({ slug }: { slug: string }) {
  const [found, setFound] = useState<FollowBannerData | null>(null);
  const navigate = useNavigate();
  useEffect(() => { const carried = takeFollowBanner(slug); if (carried) setFound(carried); }, [slug]);
  if (!found) return null;
  const { ideas } = found;
  // Saved on the device the same way the box saves a result, never to the questions table.
  function others() {
    if (!ideas) return;
    saveIdeas(sessionStorage, ideas);
    markIdeasFresh(sessionStorage);
    void navigate({ to: "/ideas" });
  }
  return <aside data-testid="follow-banner" className="mt-2 space-y-2 rounded-2xl border border-border bg-card p-4 text-card-foreground">
    <p className="text-base leading-relaxed">{followBanner(found.title)}</p>
    <blockquote className="whitespace-pre-wrap border-l-2 pl-4 text-base leading-relaxed text-muted-foreground [overflow-wrap:anywhere]">{followQuote(found.text)}</blockquote>
    {ideas && <button type="button" data-testid="follow-other-ideas" onClick={others}
      className="inline-flex min-h-11 items-center text-left text-sm text-muted-foreground underline underline-offset-4">{FOLLOW_OTHER_IDEAS}</button>}
  </aside>;
}
