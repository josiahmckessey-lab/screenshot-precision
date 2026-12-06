import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";

import { Button } from "@/components/ui/button";
import { WELCOME_INVITATION } from "@/content/about";
import { supabase } from "@/integrations/supabase/client";
import {
  PATH_ANOTHER, PATH_ASK_OWN, PATH_DIFFERENT, PATH_EXPLORE, PATH_EXPLORE_SHORT, PATH_KEEP_GOING, PATH_LEAD_INS, PATH_MAKES_SENSE, PATH_NO, PATH_NOTICED,
  PATH_REST, PATH_REST_NOW, PATH_SKIP, PATH_START_OVER, PATH_TELL_MORE, PATH_TYPING_LABEL, PATH_UNDERNEATH, PATH_YES,
} from "@/lib/brand";
import { pick_next_doors } from "@/lib/next-doors.functions";
import {
  advance, currentCard, keepGoing, newSitting, noticed, PATH_MOMENT_MS, PATH_TYPING_MS, pathSlug, readPath, readRecent, recordShown, savePath, sceneLines, startOver, tapFor,
  unseenCards, withTap, type PathChoice, type PathHook, type PathState,
} from "@/lib/path";
import { readTrail } from "@/lib/trail";
import { FOLLOW_INPUT_ID } from "@/lib/welcome";

const QUIET = "inline-flex min-h-11 items-center text-base text-muted-foreground underline underline-offset-4";
const BIG = "h-auto min-h-14 w-full whitespace-normal px-4 py-3 text-lg";
const LINE = "font-display text-xl leading-relaxed";
const REPLY = "ml-auto w-fit max-w-[80%] rounded-2xl rounded-br-md bg-primary px-4 py-2 text-lg text-primary-foreground";
const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Counts one tap by topic, choice and day. No words and no identity go with it, and a failure is silent. */
function recordTap(topic: number, choice: PathChoice) {
  try { void Promise.resolve(supabase.rpc("record_tap", { _topic: topic, _choice: choice })).then(() => undefined, () => undefined); }
  catch { /* The thread moves on even when the count cannot be kept. */ }
}

type ThreadLine = { text: string; kind: "line" | "reply" | "question" };

/** One card as a thread that grows a line at a time, with a short typing pause before each library line. */
function Thread({ hook, lead, answered, onYes, onNo, onAnother }: {
  hook: PathHook; lead: string; answered: boolean; onYes: () => void; onNo: () => void; onAnother: () => void;
}) {
  const opening: ThreadLine[] = [lead, ...sceneLines(hook.scene), PATH_MAKES_SENSE].map((text) => ({ text, kind: "line" }));
  const lines: ThreadLine[] = answered ? [
    ...opening, { text: PATH_YES, kind: "reply" },
    ...(hook.payoff ? [{ text: hook.payoff, kind: "line" } as const] : []),
    { text: PATH_UNDERNEATH, kind: "line" }, { text: hook.your_question, kind: "question" },
  ] : opening;
  // A card already answered when the page opens, or a reader who asks for less motion, sees every line at once.
  const [shown, setShown] = useState(() => (answered || reducedMotion() ? lines.length : 0));
  useEffect(() => {
    if (reducedMotion()) { setShown(lines.length); return; }
    if (shown >= lines.length) return;
    // The reader's own reply appears at once; library lines wait for the typing pause.
    const timer = window.setTimeout(() => setShown((count) => count + 1), lines[shown]?.kind === "reply" ? 0 : PATH_TYPING_MS);
    return () => window.clearTimeout(timer);
  }, [shown, lines.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const visible = Math.min(shown, lines.length);
  const done = visible >= lines.length;
  // Each new line or set of buttons is brought into view above the follow box, without moving a page that already shows it.
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (visible === 0) return;
    end.current?.scrollIntoView?.({ block: "nearest", behavior: reducedMotion() ? "auto" : "smooth" });
  }, [visible, done]);

  return <div data-testid="path-thread" className="flex flex-col gap-4">
    <div aria-live="polite" className="flex flex-col gap-4">
      {lines.slice(0, visible).map((line, index) => line.kind === "reply"
        ? <p key={index} data-testid="path-reply" className={REPLY}>{line.text}</p>
        : line.kind === "question"
          ? <p key={index} data-testid="path-your-question" className="font-display text-3xl leading-snug">{line.text}</p>
          : <p key={index} data-testid="path-line" className={LINE}>{line.text}</p>)}
    </div>
    {!done && lines[visible]?.kind !== "reply" && <p data-testid="path-typing" role="img" aria-label={PATH_TYPING_LABEL} className="flex h-8 items-center gap-1.5">
      {[0, 1, 2].map((dot) => <span key={dot} className="size-2 animate-pulse rounded-full bg-muted-foreground" style={{ animationDelay: `${dot * 150}ms` }} />)}
    </p>}
    {done && !answered && <div className="grid grid-cols-2 gap-3 pt-2">
      <Button variant="outline" size="xl" className={BIG} onClick={onYes}>{PATH_YES}</Button>
      <Button variant="outline" size="xl" className={BIG} onClick={onNo}>{PATH_NO}</Button>
    </div>}
    {done && answered && <div className="grid gap-3 pt-2 sm:grid-cols-2">
      <Button asChild variant="calm" size="xl" className={BIG}><Link to="/topic/$slug" params={{ slug: pathSlug(hook.topic_number) }}>{PATH_TELL_MORE}</Link></Button>
      <Button variant="outline" size="xl" className={BIG} onClick={onAnother}>{PATH_ANOTHER}</Button>
    </div>}
    <div ref={end} aria-hidden="true" className="scroll-mb-[calc(var(--follow-bar,0px)+1.5rem)]" />
  </div>;
}

/** The question path: one stored card at a time as a short conversation, with the sitting kept for this tab only. */
export function QuestionPath({ hooks }: { hooks: readonly PathHook[] }) {
  const available = hooks.map((hook) => hook.topic_number);
  // Null until the sitting is read from the device, after the page is live.
  const [state, setState] = useState<PathState | null>(null);
  const [moment, setMoment] = useState(false);
  const [round, setRound] = useState(0);
  const suggestion = useRef<{ card: number; pick: number | null } | null>(null);
  const pick = useServerFn(pick_next_doors);

  useEffect(() => {
    const start = readPath(available) ?? newSitting(available, readRecent());
    if (start) { savePath(start); setState(start); }
    // Read once: the cards do not change while the page is open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!moment) return;
    const timer = window.setTimeout(() => setMoment(false), PATH_MOMENT_MS);
    return () => window.clearTimeout(timer);
  }, [moment]);

  const card = state ? currentCard(state) : 0;
  // Each card shown is noted on the device, so the next sitting opens on a different one.
  useEffect(() => { if (card) recordShown(card); }, [card]);
  // While a card is read, the existing picker is asked which unseen card to offer next.
  // It receives topic numbers and tapped tokens only. Any failure means the next card in the sitting's shuffle.
  useEffect(() => {
    if (!state || !card) return;
    const candidates = unseenCards(state, available);
    if (candidates.length < 2 || suggestion.current?.card === card) return;
    suggestion.current = { card, pick: null };
    let live = true;
    void Promise.resolve().then(() => pick({ data: { topic_number: card, candidates, trail: readTrail() } }))
      .then((result) => { if (live && suggestion.current?.card === card) suggestion.current = { card, pick: result?.picked?.[0] ?? null }; }, () => undefined);
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [card]);

  const intro = <p className="text-center text-sm text-muted-foreground">{WELCOME_INVITATION}</p>;
  if (!state) return intro;
  const hook = hooks.find((item) => item.topic_number === card);
  const choice = tapFor(state, card);
  // Read at the moment of moving on, since the pick may arrive while the card is on screen.
  const suggested = () => (suggestion.current?.card === card ? suggestion.current.pick : null);
  const update = (next: PathState) => { savePath(next); setState(next); };
  const tap = (picked: PathChoice) => {
    if (choice) return;
    recordTap(card, picked);
    const tapped = withTap(state, card, picked);
    if (picked === "yes") return update(tapped);
    setMoment(true);
    update(advance(tapped, available, suggested()));
  };
  const next = () => update(advance(state, available, suggested()));
  const restart = () => {
    const fresh = startOver(available);
    if (!fresh) return;
    suggestion.current = null;
    setMoment(false);
    setRound((count) => count + 1);
    setState(fresh);
  };
  const focusBox = () => document.getElementById(FOLLOW_INPUT_ID)?.focus();
  const lines = noticed(state).flatMap((topic) => hooks.filter((item) => item.topic_number === topic));
  const canContinue = unseenCards(state, available).length > 0;
  const open = !moment && !state.rest && hook !== undefined && !choice;

  return <>
    {intro}
    <div data-testid="path-card" className="flex min-h-[20rem] flex-col gap-4">
      {moment ? <div aria-live="polite" className="flex flex-col gap-4">
        <p data-testid="path-reply" className={REPLY}>{PATH_NO}</p>
        <p data-testid="path-moment" className={LINE}>{PATH_DIFFERENT}</p>
      </div>
      : state.rest ? <div aria-live="polite" className="flex flex-col gap-5">
        <h2 className="font-display text-2xl leading-snug">{PATH_REST}</h2>
        {lines.length > 0 && <div className="space-y-3">
          <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{PATH_NOTICED}</h3>
          <ul data-testid="path-noticed" className="space-y-3">
            {lines.map((item) => <li key={item.topic_number} className="font-display text-xl leading-snug">{item.your_question}</li>)}
          </ul>
        </div>}
        <div className="grid gap-3 sm:grid-cols-2">
          {canContinue && <Button variant="calm" size="xl" className={BIG} onClick={() => update(keepGoing(state, available, suggested()))}>{PATH_KEEP_GOING}</Button>}
          <Button asChild variant="outline" size="xl" className={BIG}><Link to="/examples">{PATH_EXPLORE}</Link></Button>
        </div>
        <Link to="/examples" className={`${QUIET} self-center`}>{PATH_REST_NOW}</Link>
      </div>
      : hook ? <Thread key={`${round}-${card}`} hook={hook} lead={PATH_LEAD_INS[(state.seen.length - 1) % PATH_LEAD_INS.length] ?? PATH_LEAD_INS[0]}
          answered={choice === "yes"} onYes={() => tap("yes")} onNo={() => tap("no")} onAnother={next} />
      : null}
    </div>
    <div data-testid="path-links" className="flex flex-wrap justify-center gap-x-6 gap-y-1">
      {open && <button type="button" className={QUIET} onClick={next}>{PATH_SKIP}</button>}
      <button type="button" className={QUIET} onClick={focusBox}>{PATH_ASK_OWN}</button>
      <Link to="/examples" className={QUIET}>{PATH_EXPLORE_SHORT}</Link>
      <button type="button" className={QUIET} onClick={restart}>{PATH_START_OVER}</button>
    </div>
  </>;
}
