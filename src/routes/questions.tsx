import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { AppShell } from "@/components/app/AppShell";
import { KeptCheckBack } from "@/components/app/KeptCheckBack";
import { QuestionPath } from "@/components/app/QuestionPath";
import { supabase } from "@/integrations/supabase/client";
import type { PathHook } from "@/lib/path";
import { APP_DESCRIPTION, APP_NAME, MENU_ITEM_QUESTIONS, WELCOME_REPLAY } from "@/lib/brand";
import { clearWelcome } from "@/lib/welcome";
import { WELCOME_INVITATION } from "@/content/about";

export const Route = createFileRoute("/questions")({
  head: () => {
    const title = `${MENU_ITEM_QUESTIONS} | ${APP_NAME}`;
    return { meta: [
      { title },
      { name: "description", content: APP_DESCRIPTION },
      { property: "og:title", content: title },
      { property: "og:description", content: APP_DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ] };
  },
  component: Questions,
});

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

function Questions() {
  const navigate = useNavigate();
  // "loading" until the cards are read; null means they cannot be shown, so the page gives way to the examples.
  const [hooks, setHooks] = useState<PathHook[] | null | "loading">("loading");
  useEffect(() => {
    let live = true;
    void loadHooks().then((rows) => { if (live) setHooks(rows); });
    return () => { live = false; };
  }, []);
  useEffect(() => {
    if (hooks === null) void navigate({ to: "/examples", replace: true });
  }, [hooks, navigate]);

  return (
    <AppShell>
      <section className="fade-up flex flex-col gap-6 pb-4">
        <h1 className="sr-only">{APP_NAME}</h1>
        {hooks === "loading" || hooks === null
          ? <p className="text-center text-sm text-muted-foreground">{WELCOME_INVITATION}</p>
          : <QuestionPath hooks={hooks} />}
        <KeptCheckBack />
        <Link to="/welcome" search={{ s: "welcome" }} onClick={clearWelcome} className={REPLAY}>{WELCOME_REPLAY}</Link>
      </section>
    </AppShell>
  );
}
