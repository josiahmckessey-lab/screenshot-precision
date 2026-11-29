import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowRight } from "lucide-react";
import { Md } from "@/components/app/TopicCards";
import { Button } from "@/components/ui/button";
import {
  BACK_LABEL, LENS_LABELS, SCENE_ALL_SOURCES, SCENE_ANGLE_ASK, SCENE_ANGLE_LEAD, SCENE_BEHIND, SCENE_CLOSER, SCENE_CONTINUE,
  SCENE_DOORS, SCENE_FULL_LINK, SCENE_FURTHER, SCENE_KNOW_LINE, SCENE_LANDED, SCENE_NEXT, SCENE_NEXT_CAPTION, SCENE_SOURCES,
  SCENE_SURE, SCENE_VIEWS_HINT, SCENE_VIEWS_OTHER, SCENE_VIEWS_QUESTION, sceneBehindLabel,
} from "@/lib/brand";
import type { LensKey } from "@/lib/acknowledge";
import { DOORS_TIMEOUT_MS, fallbackDoors, type DoorsResult } from "@/lib/next-doors";
import { pick_next_doors } from "@/lib/next-doors.functions";
import type { SceneData, SceneDoor } from "@/lib/scene";
import { addTrail, readTrail } from "@/lib/trail";

type Step = "scene" | "views" | "angle" | "reply" | "why" | "know" | "try";
type Landed = (typeof SCENE_LANDED)[number]["id"];
type Topic = { slug: string; title: string; picture: string; sentence: string; level1: string; level2: string; level3: string; try_text: string };

const choiceClass = "h-auto min-h-12 w-full justify-start whitespace-normal rounded-2xl px-5 py-3 text-left text-base";
const muted = "text-base leading-relaxed text-muted-foreground";
const display = "font-display text-2xl leading-snug";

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
  const [trailOfSteps, setSteps] = useState<Step[]>(["scene"]);
  const [landed, setLanded] = useState<Landed | null>(null);
  const [depth, setDepth] = useState(1);
  const [lens, setLens] = useState<LensKey | null>(null);
  const [sources, setSources] = useState(false);
  const top = useRef<HTMLElement>(null);
  const step = trailOfSteps.at(-1) ?? "scene";
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    top.current?.scrollIntoView?.({ block: "start" });
    top.current?.focus({ preventScroll: true });
  }, [step]);

  const go = (next: Step) => setSteps((steps) => [...steps, next]);
  const reply = SCENE_LANDED.find((choice) => choice.id === landed);
  const active = scene.lenses.find((item) => item.lens === lens);
  const doors = <NextDoors key={step} topicNumber={scene.topic_number} doors={scene.doors} />;

  return <article ref={top} tabIndex={-1} className="flex flex-1 flex-col gap-6 py-4 outline-hidden">
    <h1 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{topic.title}</h1>
    <div className="space-y-6" data-testid={`scene-step-${step}`}>
      {step === "scene" && <>
        <Md text={topic.picture} className={display} />
        <Button variant="calm" className="min-h-12 px-8 text-base" onClick={() => go("views")}>{SCENE_CONTINUE}</Button>
      </>}
      {step === "views" && <>
        <div className="space-y-2">
          <h2 className={display}>{SCENE_VIEWS_QUESTION}</h2>
          <p className={muted}>{SCENE_VIEWS_HINT}</p>
        </div>
        <ul className="space-y-3">
          {[...scene.views, SCENE_VIEWS_OTHER].map((view) => <li key={view}>
            <Button variant="outline" className={choiceClass} onClick={() => go("angle")}>{view}</Button>
          </li>)}
        </ul>
      </>}
      {step === "angle" && <>
        <p className={muted}>{SCENE_ANGLE_LEAD}</p>
        <p className={display}>{topic.sentence}</p>
        <p className={muted}>{SCENE_ANGLE_ASK}</p>
        <ul className="space-y-3">
          {SCENE_LANDED.map((choice) => <li key={choice.id}>
            <Button variant="outline" className={choiceClass} onClick={() => { setLanded(choice.id); addTrail(choice.id); go("reply"); }}>{choice.label}</Button>
          </li>)}
        </ul>
      </>}
      {step === "reply" && <>
        {reply && <p className={display}>{reply.reply}</p>}
        <p className={muted}>{SCENE_CLOSER}</p>
        <ul className="space-y-3">
          {SCENE_DOORS.map((door) => <li key={door.id}>
            <Button variant="outline" className={choiceClass} onClick={() => { addTrail(door.id); go(door.id); }}>{door.label}</Button>
          </li>)}
        </ul>
      </>}
      {step === "why" && <>
        <Md text={topic.level1} />
        {depth >= 2 && <Md text={topic.level2} />}
        {depth >= 3 && <Md text={topic.level3} />}
        {depth < 3 && <Button variant="calm" className="min-h-12 px-8 text-base" onClick={() => setDepth(depth + 1)}>{depth === 1 ? SCENE_FURTHER : SCENE_SOURCES}</Button>}
        {doors}
      </>}
      {step === "know" && <>
        <p className={muted}>{SCENE_DOORS[1].label}</p>
        <p className="text-lg leading-relaxed">{SCENE_KNOW_LINE}</p>
        <ul className="flex flex-wrap gap-2">
          {scene.lenses.map((item) => <li key={item.lens}>
            <Button variant="outline" aria-pressed={lens === item.lens} className="h-auto min-h-11 rounded-full px-4 py-2 text-base aria-pressed:border-primary aria-pressed:bg-accent"
              onClick={() => { setLens(item.lens); addTrail(item.lens); }}>{LENS_LABELS[item.lens]}</Button>
          </li>)}
        </ul>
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
        {sources ? <Md text={topic.level3} /> : <Button variant="quiet" className="min-h-12 rounded-full px-6 text-base" onClick={() => setSources(true)}>{SCENE_ALL_SOURCES}</Button>}
        {doors}
      </>}
      {step === "try" && <>
        <Md text={topic.try_text} className={display} />
        {doors}
      </>}
    </div>
    <nav className="flex flex-wrap items-center gap-x-6 pt-2">
      {trailOfSteps.length > 1 && <button type="button" data-testid="scene-back" onClick={() => setSteps((steps) => steps.slice(0, -1))}
        className="inline-flex min-h-12 items-center text-muted-foreground underline underline-offset-4">{BACK_LABEL}</button>}
      <Link to="/topic/$slug" params={{ slug: topic.slug }} search={{ view: "full" }}
        className="inline-flex min-h-12 items-center text-muted-foreground underline underline-offset-4">{SCENE_FULL_LINK}</Link>
    </nav>
  </article>;
}
