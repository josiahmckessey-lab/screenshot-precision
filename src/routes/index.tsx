import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { AppShell } from "@/components/app/AppShell";
import { KeptCheckBack } from "@/components/app/KeptCheckBack";
import { LampIllustration } from "@/components/app/LampIllustration";
import { QuestionPath } from "@/components/app/QuestionPath";
import { supabase } from "@/integrations/supabase/client";
import type { PathHook } from "@/lib/path";
import { ArrowRight } from "lucide-react";
import { APP_DESCRIPTION, APP_NAME, APP_PREVIEW_TITLE, HOME_DOOR_ASK_LINE, HOME_DOOR_ASK_TITLE, HOME_DOOR_EXPLORE_LINE, HOME_DOOR_EXPLORE_TITLE, HOME_DOOR_WHY_LINE, HOME_DOOR_WHY_TITLE, WELCOME_REPLAY } from "@/lib/brand";
import { clearWelcome } from "@/lib/welcome";
import { WELCOME_HEADING, WELCOME_INVITATION } from "@/content/about";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: APP_PREVIEW_TITLE },
      { name: "description", content: APP_DESCRIPTION },
      { property: "og:title", content: APP_PREVIEW_TITLE },
      { property: "og:description", content: APP_DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Home,
});

const DOORS = [
  { to: "/ask", title: HOME_DOOR_ASK_TITLE, line: HOME_DOOR_ASK_LINE },
  { to: "/examples", title: HOME_DOOR_EXPLORE_TITLE, line: HOME_DOOR_EXPLORE_LINE },
  { to: "/why", title: HOME_DOOR_WHY_TITLE, line: HOME_DOOR_WHY_LINE },
] as const;

const REPLAY = "inline-flex min-h-12 items-center self-center text-sm text-muted-foreground underline underline-offset-4";

/** Active question cards, or null when the table cannot be read or holds none. */
async function loadHooks(): Promise<PathHook[] | null> {
  try {
    const { data, error } = await supabase.from("library_hooks").select("*").eq("status", "active");
    if (error || !Array.isArray(data)) return null;
    // The payoff column is optional and newer than the generated types, so it is read with a guard.
    const rows = data.filter((row) => row.scene?.trim() && row.your_question?.trim()).map((row): PathHook => {
      const payoff = (row as { payoff?: unknown }).payoff;
      return { topic_number: row.topic_number, scene: row.scene, your_question: row.your_question, payoff: typeof payoff === "string" && payoff.trim() ? payoff.trim() : null };
    });
    return rows.length > 0 ? rows : null;
  } catch { return null; }
}

function Home() {
  // "loading" until the cards are read; null means the three doors show instead.
  const [hooks, setHooks] = useState<PathHook[] | null | "loading">("loading");
  useEffect(() => {
    let live = true;
    void loadHooks().then((rows) => { if (live) setHooks(rows); });
    return () => { live = false; };
  }, []);
  const replay = <Link to="/welcome" search={{ s: "welcome" }} onClick={clearWelcome} className={REPLAY}>{WELCOME_REPLAY}</Link>;

  if (hooks !== null) return (
    <AppShell>
      <section className="fade-up flex flex-col gap-6 pb-4">
        <h1 className="sr-only">{APP_NAME}</h1>
        {hooks === "loading"
          ? <p className="text-center text-sm text-muted-foreground">{WELCOME_INVITATION}</p>
          : <QuestionPath hooks={hooks} />}
        <KeptCheckBack />
        {replay}
      </section>
    </AppShell>
  );

  return (
    <AppShell>
      <section data-testid="home-doors" className="fade-up flex flex-col gap-6 py-8">
        <div className="mx-auto w-full max-w-[240px]"><LampIllustration /></div>
        <h1 className="text-center text-4xl leading-tight">{WELCOME_HEADING}</h1>
        <p className="text-center font-display text-lg leading-relaxed text-primary">{WELCOME_INVITATION}</p>
        <KeptCheckBack />
        <nav className="flex flex-col gap-3">
          {DOORS.map((door) => (
            <Link key={door.to} to={door.to}
              className="grid min-h-[64px] w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-2xl border bg-card px-5 py-3 text-card-foreground hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring">
              <span className="min-w-0">
                <span className="block text-[18px] font-medium leading-snug">{door.title}</span>
                <span className="block text-[14px] leading-snug text-muted-foreground">{door.line}</span>
              </span>
              <ArrowRight aria-hidden="true" className="size-5 shrink-0" />
            </Link>
          ))}
        </nav>
        {replay}
      </section>
    </AppShell>
  );
}
