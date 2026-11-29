import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Md } from "@/components/app/TopicCards";
import { Button } from "@/components/ui/button";
import {
  LENS_LABELS, SCENE_RESTART, SCENE_ALL_SOURCES, SCENE_ANGLE_ASK, SCENE_ANGLE_LEAD, SCENE_BEHIND, SCENE_CLOSER, SCENE_CONTINUE,
  SCENE_DOORS, SCENE_FULL_LINK, REFERENCES_TOPIC_LINK, SCENE_FURTHER, SCENE_KNOW_LINE, SCENE_LANDED, SCENE_NEXT, SCENE_NEXT_CAPTION, SCENE_SOURCES,
  SCENE_SURE, SCENE_VIEWS_HINT, SCENE_VIEWS_OTHER, SCENE_VIEWS_QUESTION, sceneBehindLabel,
} from "@/lib/brand";
import type { LensKey } from "@/lib/acknowledge";
import { DOORS_TIMEOUT_MS, fallbackDoors, type DoorsResult } from "@/lib/next-doors";
import { pick_next_doors } from "@/lib/next-doors.functions";
import type { SceneData, SceneDoor } from "@/lib/scene";
import { addTrail, readTrail } from "@/lib/trail";
import { useFollowTarget } from "@/lib/follow-target";
import { referenceHash } from "@/lib/references";
import { RelateCard } from "@/components/app/RelateCard";
import type { RelateNote } from "@/lib/relate";

type Door = (typeof SCENE_DOORS)[number]["id"];
type Step = "scene" | "views" | "angle" | "reply" | "relate" | Door;
type Landed = (typeof SCENE_LANDED)[number]["id"];
type Topic = { slug: string; title: string; picture: string; sentence: string; level1: string; level2: string; level3: string; try_text: string };

const choiceClass = "h-auto min-h-12 w-full justify-start whitespace-normal rounded-2xl px-5 py-3 text-left text-base";
const muted = "text-base leading-relaxed text-muted-foreground";
const display = "font-display text-2xl leading-snug";
const chosenClass = "inline-flex w-fit rounded-full border border-border px-3 py-1 text-sm text-muted-foreground";
const quietLink = "inline-flex min-h-12 items-center text-muted-foreground underline underline-offset-4";
export const SCENE_TYPE_MS = 20;
export const SCENE_TYPE_PAUSE_MS = 400;

const reducedMotion = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Types a line out once, after a short pause. The whole line is always in the page for screen readers. */
function Typed({ text, className }: { text: string; className: string }) {
  const [count, setCount] = useState(() => (reducedMotion() ? text.length : 0));
  useEffect(() => {
    if (reducedMotion()) return;
    let shown = 0;
    let id: ReturnType<typeof setTimeout>;
    const tick = () => {
      shown += 1;
      setCount(shown);
      if (shown < text.length) id = setTimeout(tick, SCENE_TYPE_MS);
    };
    id = setTimeout(tick, SCENE_TYPE_PAUSE_MS);
    return () => clearTimeout(id);
    // Typed once when the line first appears, never again on a later render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return <p className={className}>
    <span className="sr-only">{text}</span>
    <span aria-hidden="true" data-testid="typed-line">{text.slice(0, count)}<span className="invisible">{text.slice(count)}</span></span>
  </p>;
}

function Chosen({ label }: { label: string }) {
  return <p data-testid="scene-chosen" className={chosenClass}>{label}</p>;
}

/** Up to three stored pages to go to next. The order may come from an AI; the words never do. */
function NextDoors({ topicNumber, doors }: { topicNumber: number; doors: SceneDoor[] }) {
  const pick = useServerFn(pick_next_doors);
  const [result, setResult] = useState<DoorsResult | null>(null);
  useEffect(() => {
    if (doors.length === 0) return;
    let live = true;
    const candidates = doors.map((door) => door.topic_number);
    const fallback = fallbackDoors(candidates);
    const timer = setTimeout(() => { if (live) setResult((now) => now ?? fallback); }, DOORS_TIMEOUT_MS);
    pick({ data: { topic_number: topicNumber, candidates, trail: readTrail() } })
      .then((reply) => (reply.ai && reply.picked.length > 0 && reply.picked.every((number) => candidates.includes(number)) ? reply : fallback), () => fallback)
      .then((reply) => { if (live) setResult((now) => now ?? reply); });
    return () => { live = false; clearTimeout(timer); };
    // Asked once each time these doors open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  if (doors.length === 0 || !result) return null;
  const shown = result.picked.flatMap((number) => doors.filter((door) => door.topic_number === number));
  return <section className="space-y-3 border-t border-border pt-6">
    <p className={muted}>{SCENE_NEXT}</p>
    <ul className="space-y-3">
      {shown.map((door) => <li key={door.slug}>
        <Button asChild variant="outline" className={`${choiceClass} justify-between gap-3`}>
          <Link to="/topic/$slug" params={{ slug: door.slug }}><span className="min-w-0">{door.home_line}</span><ArrowRight aria-hidden="true" className="size-4 shrink-0" /></Link>
        </Button>
      </li>)}
    </ul>
    {result.ai && <p className="text-sm text-muted-foreground">{SCENE_NEXT_CAPTION}</p>}
  </section>;
}

export function SceneFlow({ topic, scene }: { topic: Topic; scene: SceneData }) {
  // Every opened step stays in one column, newest last.
  const [steps, setSteps] = useState<Step[]>(["scene"]);
  const [view, setView] = useState<string | null>(null);
  const [landed, setLanded] = useState<Landed | null>(null);
  // Which closer look was picked, keyed by the step it was picked on.
  const [picked, setPicked] = useState<Partial<Record<Step, Door>>>({});
  const [depth, setDepth] = useState(1);
  const [lens, setLens] = useState<LensKey | null>(null);
  const [sources, setSources] = useState(false);
  const [run, setRun] = useState(0);
  const [focus, setFocus] = useState<{ step: Step; n: number } | null>(null);
  const [still, setStill] = useState(false);
  const top = useRef<HTMLElement>(null);
  const nodes = useRef<Partial<Record<Step, HTMLElement | null>>>({});
  const [relate, setRelate] = useState<RelateNote | null>(null);
  // The relate card sits in the thread where it was asked for, without ending the step before it.
  const last = steps.filter((step) => step !== "relate").at(-1) ?? "scene";

  // The newest step is brought into view; smoothly, unless the device asks for less motion.
  useEffect(() => {
    if (!focus) return;
    const el = nodes.current[focus.step];
    el?.scrollIntoView?.({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
    el?.focus({ preventScroll: true });
  }, [focus]);

  function open(step: Step) {
    setStill(reducedMotion());
    // A closer look that is already in the thread moves to the end instead of appearing twice.
    setSteps((now) => (now.includes(step) ? (step === "why" || step === "know" || step === "try" || step === "relate" ? [...now.filter((s) => s !== step), step] : now) : [...now, step]));
    setFocus((now) => ({ step, n: (now?.n ?? 0) + 1 }));
  }
  function pickDoor(from: Step, door: Door) {
    setPicked((now) => ({ ...now, [from]: door }));
    addTrail(door);
    open(door);
  }
  function restart() {
    setSteps(["scene"]); setView(null); setLanded(null); setPicked({}); setDepth(1); setLens(null); setSources(false); setRelate(null);
    setRun((n) => n + 1);
    top.current?.scrollIntoView?.({ behavior: reducedMotion() ? "auto" : "smooth", block: "start" });
  }

  // What a line typed into the follow along box may ask of this picture.
  useFollowTarget({ topicNumber: scene.topic_number, slug: topic.slug }, (intent, field) => {
    if (intent === "sources") {
      if (field && scene.lenses.some((item) => item.lens === field)) setLens(field);
      open("know");
    } else if (intent === "deeper") {
      if (steps.includes("why")) setDepth((now) => Math.min(3, now + 1));
      open("why");
    } else open("try");
  }, (note) => { setRelate(note); open("relate"); });

  const reply = SCENE_LANDED.find((choice) => choice.id === landed);
  const active = scene.lenses.find((item) => item.lens === lens);
  const doorLabel = (id: Door | undefined) => SCENE_DOORS.find((door) => door.id === id)?.label;
  const doorChoices = (from: Step, list: readonly (typeof SCENE_DOORS)[number][]) => <ul className="space-y-3">
    {list.map((door) => <li key={door.id}>
      <Button variant="outline" className={choiceClass} onClick={() => pickDoor(from, door.id)}>{door.label}</Button>
    </li>)}
  </ul>;
  // After a closer look: the ones not opened yet while it is the newest step, then only the one picked.
  const closing = (step: Door) => {
    const rest = SCENE_DOORS.filter((door) => !steps.includes(door.id));
    const choice = doorLabel(picked[step]);
    if (step !== last) return choice ? <Chosen label={choice} /> : null;
    return <>
      {picked["reply"] && rest.length > 0 && <div className="space-y-3">
        <p className={muted}>{SCENE_CLOSER}</p>
        {doorChoices(step, rest)}
      </div>}
      <NextDoors key={step} topicNumber={scene.topic_number} doors={scene.doors} />
    </>;
  };
  const section = (step: Step, done: boolean, children: ReactNode) => <section key={step} ref={(el) => { nodes.current[step] = el; }} tabIndex={-1}
    data-testid={`scene-step-${step}`} data-done={done ? "true" : "false"}
    className={cn("scroll-mt-20 space-y-6 outline-hidden", step !== "scene" && !still && "thread-enter", done && "text-muted-foreground")}>{children}</section>;

  return <article ref={top} className="flex flex-1 scroll-mt-4 flex-col gap-6 py-4">
    <div className="sticky top-0 z-10 -mx-6 flex flex-wrap items-center justify-between gap-x-6 bg-background px-6">
      <h1 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{topic.title}</h1>
      <Link to="/topic/$slug" params={{ slug: topic.slug }} search={{ view: "full" }} className={quietLink}>{SCENE_FULL_LINK}</Link>
    </div>
    <div key={run} data-testid="scene-thread" className="flex flex-col gap-10">
      {steps.map((step) => {
        if (step === "scene") return section(step, steps.length > 1, <>
          <Md text={topic.picture} className={display} />
          {steps.length === 1 && <Button variant="calm" className="min-h-12 px-8 text-base" onClick={() => open("views")}>{SCENE_CONTINUE}</Button>}
        </>);
        if (step === "views") return section(step, view !== null, <>
          <div className="space-y-2">
            <h2 className={display}>{scene.ask_question ?? SCENE_VIEWS_QUESTION}</h2>
            <p className={muted}>{SCENE_VIEWS_HINT}</p>
          </div>
          {view !== null ? <Chosen label={view} /> : <ul className="space-y-3">
            {[...scene.views, SCENE_VIEWS_OTHER].map((item) => <li key={item}>
              <Button variant="outline" className={choiceClass} onClick={() => { setView(item); open("angle"); }}>{item}</Button>
            </li>)}
          </ul>}
        </>);
        if (step === "angle") return section(step, landed !== null, <>
          <Typed text={SCENE_ANGLE_LEAD} className={muted} />
          <p className={display}>{topic.sentence}</p>
          <p className={muted}>{SCENE_ANGLE_ASK}</p>
          {reply ? <Chosen label={reply.label} /> : <ul className="space-y-3">
            {SCENE_LANDED.map((choice) => <li key={choice.id}>
              <Button variant="outline" className={choiceClass} onClick={() => { setLanded(choice.id); addTrail(choice.id); open("reply"); }}>{choice.label}</Button>
            </li>)}
          </ul>}
        </>);
        if (step === "reply") return section(step, picked["reply"] !== undefined, <>
          {reply && <Typed text={reply.reply} className={display} />}
          <p className={muted}>{SCENE_CLOSER}</p>
          {picked["reply"] ? <Chosen label={doorLabel(picked["reply"]) ?? ""} /> : doorChoices("reply", SCENE_DOORS)}
        </>);
        if (step === "why") return section(step, step !== last, <>
          <Md text={topic.level1} />
          {depth >= 2 && <Md text={topic.level2} />}
          {depth >= 3 && <Md text={topic.level3} />}
          {step === last && depth < 3 && <Button variant="calm" className="min-h-12 px-8 text-base" onClick={() => setDepth(depth + 1)}>{depth === 1 ? SCENE_FURTHER : SCENE_SOURCES}</Button>}
          {closing(step)}
        </>);
        if (step === "know") return section(step, step !== last, <>
          <p className={muted}>{SCENE_DOORS[1].label}</p>
          <p className="text-lg leading-relaxed">{SCENE_KNOW_LINE}</p>
          {step === last ? <ul className="flex flex-wrap gap-2">
            {scene.lenses.map((item) => <li key={item.lens}>
              <Button variant="outline" aria-pressed={lens === item.lens} className="h-auto min-h-11 rounded-full px-4 py-2 text-base aria-pressed:border-primary aria-pressed:bg-accent"
                onClick={() => { setLens(item.lens); addTrail(item.lens); }}>{LENS_LABELS[item.lens]}</Button>
            </li>)}
          </ul> : active && <Chosen label={LENS_LABELS[active.lens]} />}
          {active && <section aria-live="polite" className="space-y-3 rounded-2xl border bg-card p-5 text-card-foreground">
            <p className="text-lg leading-relaxed">{active.line}</p>
            <p className={muted}>{SCENE_SURE[active.sure_label] ?? active.sure_label}</p>
            {active.behind.length > 0 && <>
              <p className={muted}>{SCENE_BEHIND}</p>
              <ul className="space-y-3">
                {active.behind.map((other) => <li key={other.slug}>
                  <Button asChild variant="outline" className={choiceClass}>
                    <Link to="/topic/$slug" params={{ slug: other.slug }}>{sceneBehindLabel(other.title, other.shared)}</Link>
                  </Button>
                </li>)}
              </ul>
            </>}
          </section>}
          {sources ? <Md text={topic.level3} /> : step === last && <Button variant="quiet" className="min-h-12 rounded-full px-6 text-base" onClick={() => setSources(true)}>{SCENE_ALL_SOURCES}</Button>}
          <Link to="/references" hash={referenceHash(scene.topic_number)} className={quietLink}>{REFERENCES_TOPIC_LINK}</Link>
          {closing(step)}
        </>);
        if (step === "relate") return relate ? section(step, false, <RelateCard note={relate} currentTitle={topic.title} />) : null;
        return section(step, step !== last, <>
          <Md text={topic.try_text} className={display} />
          {closing(step)}
        </>);
      })}
    </div>
    {steps.length > 1 && <nav className="pt-2">
      <button type="button" data-testid="scene-restart" onClick={restart} className={quietLink}>{SCENE_RESTART}</button>
    </nav>}
  </article>;
}
