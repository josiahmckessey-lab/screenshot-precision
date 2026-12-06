import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";

import { LampIllustration } from "@/components/app/LampIllustration";
import { Button } from "@/components/ui/button";
import { WELCOME_INVITATION } from "@/content/about";
import { supabase } from "@/integrations/supabase/client";
import {
  PATH_ASK_OWN, PATH_DIFFERENT, PATH_EXPLORE, PATH_FAMILIAR, PATH_KEEP_GOING, PATH_MAYBE, PATH_NEXT, PATH_NOT_REALLY, PATH_NOTICED,
  PATH_REST, PATH_REST_NOW, PATH_SHOW_PICTURE, PATH_SKIP, PATH_WHY, PATH_YOUR_QUESTION,
} from "@/lib/brand";
import { pick_next_doors } from "@/lib/next-doors.functions";
import {
  advance, currentCard, keepGoing, newSitting, noticed, PATH_MOMENT_MS, pathSlug, readPath, savePath, tapFor, unseenCards, withTap,
  type PathChoice, type PathHook, type PathState,
} from "@/lib/path";
import { readTrail } from "@/lib/trail";
import { FOLLOW_INPUT_ID } from "@/lib/welcome";

const QUIET = "inline-flex min-h-11 items-center text-base text-muted-foreground underline underline-offset-4";
const BIG = "h-auto min-h-14 w-full whitespace-normal px-4 py-3 text-lg";
const CHOICES: readonly { choice: PathChoice; label: string }[] = [
  { choice: "familiar", label: PATH_FAMILIAR }, { choice: "maybe", label: PATH_MAYBE }, { choice: "not_really", label: PATH_NOT_REALLY },
];

/** Counts one tap by topic, choice and day. No words and no identity go with it, and a failure is silent. */
function recordTap(topic: number, choice: PathChoice) {
  try { void Promise.resolve(supabase.rpc("record_tap", { _topic: topic, _choice: choice })).then(() => undefined, () => undefined); }
  catch { /* The card moves on even when the count cannot be kept. */ }
}

/** The question path: one stored card at a time, with the sitting kept for this tab only. */
export function QuestionPath({ hooks }: { hooks: readonly PathHook[] }) {
  const available = hooks.map((hook) => hook.topic_number);
  // Null until the sitting is read from the device, after the page is live.
  const [state, setState] = useState<PathState | null>(null);
  const [moment, setMoment] = useState(false);
  const suggestion = useRef<{ card: number; pick: number | null } | null>(null);
  const pick = useServerFn(pick_next_doors);

  useEffect(() => {
    const start = readPath(available) ?? newSitting(available);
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
  // While a card is read, the existing picker is asked which unseen card to offer next.
  // It receives topic numbers and tapped tokens only. Any failure means the standing order.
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

  if (!state) return <Shell />;
  const hook = hooks.find((item) => item.topic_number === card);
  const choice = tapFor(state, card);
  // Read at the moment of moving on, since the pick may arrive while the card is on screen.
  const suggested = () => (suggestion.current?.card === card ? suggestion.current.pick : null);
  const update = (next: PathState) => { savePath(next); setState(next); };
  const tap = (picked: PathChoice) => {
    if (choice) return;
    recordTap(card, picked);
    const tapped = withTap(state, card, picked);
    if (picked !== "not_really") return update(tapped);
    setMoment(true);
    update(advance(tapped, available, suggested()));
  };
  const next = () => update(advance(state, available, suggested()));
  const focusBox = () => document.getElementById(FOLLOW_INPUT_ID)?.focus();
  const lines = noticed(state).flatMap((topic) => hooks.filter((item) => item.topic_number === topic));
  const canContinue = unseenCards(state, available).length > 0;
  const onCard = !moment && !state.rest && hook !== undefined && !choice;

  return <>
    <Shell>
      <div aria-live="polite" className="flex flex-col gap-5">
        {moment ? <p data-testid="path-moment" className="py-6 text-center font-display text-2xl leading-snug">{PATH_DIFFERENT}</p>
        : state.rest ? <>
          <h2 className="text-center font-display text-2xl leading-snug">{PATH_REST}</h2>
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
        </>
        : !hook ? null
        : choice ? <>
          <p className="text-base text-muted-foreground">{PATH_YOUR_QUESTION}</p>
          <p data-testid="path-your-question" className="font-display text-2xl leading-snug">{hook.your_question}</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Button asChild variant="calm" size="xl" className={BIG}><Link to="/topic/$slug" params={{ slug: pathSlug(card) }}>{PATH_SHOW_PICTURE}</Link></Button>
            <Button variant="outline" size="xl" className={BIG} onClick={next}>{PATH_NEXT}</Button>
          </div>
        </>
        : <>
          <p data-testid="path-scene" className="text-lg leading-relaxed">{hook.scene}</p>
          <p data-testid="path-ask" className="font-display text-2xl leading-snug">{hook.ask}</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {CHOICES.map((item) => <Button key={item.choice} variant="outline" size="xl" className={BIG} onClick={() => tap(item.choice)}>{item.label}</Button>)}
          </div>
        </>}
      </div>
    </Shell>
    <div data-testid="path-links" className="flex flex-wrap justify-center gap-x-6 gap-y-1">
      {onCard && <button type="button" className={QUIET} onClick={next}>{PATH_SKIP}</button>}
      <button type="button" className={QUIET} onClick={focusBox}>{PATH_ASK_OWN}</button>
      {!state.rest && <Link to="/examples" className={QUIET}>{PATH_EXPLORE}</Link>}
      <Link to="/why" className={QUIET}>{PATH_WHY}</Link>
    </div>
  </>;
}

function Shell({ children }: { children?: ReactNode }) {
  return <div data-testid="path-card" className="flex min-h-[26rem] flex-col gap-5 rounded-3xl border bg-card p-6 text-card-foreground">
    <div className="mx-auto w-full max-w-[140px]"><LampIllustration /></div>
    <p className="text-center text-sm text-muted-foreground">{WELCOME_INVITATION}</p>
    {children}
  </div>;
}
