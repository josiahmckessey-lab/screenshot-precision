import { createFileRoute, Link } from "@tanstack/react-router";

import { AppShell } from "@/components/app/AppShell";
import { KeptCheckBack } from "@/components/app/KeptCheckBack";
import { LampIllustration } from "@/components/app/LampIllustration";
import { Button } from "@/components/ui/button";
import { APP_DESCRIPTION, APP_PREVIEW_TITLE, HOME_ABOUT, HOME_START, HOW_TITLE, PATH_ASK_OWN, PATH_EXPLORE_SHORT } from "@/lib/brand";
import { clearPath } from "@/lib/path";
import { WELCOME_HEADING, WELCOME_INVITATION } from "@/content/about";

export const Route = createFileRoute("/home")({
  head: () => ({
    meta: [
      { title: APP_PREVIEW_TITLE },
      { name: "description", content: APP_DESCRIPTION },
      { property: "og:title", content: APP_PREVIEW_TITLE },
      { property: "og:description", content: APP_DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Home,
});

const QUIET = "inline-flex min-h-12 items-center px-2 text-base text-muted-foreground underline underline-offset-4";

// The resting page behind every Home control. It reads no cards and never opens a question; Start here only drops the old sitting.
function Home() {
  return (
    <AppShell>
      <section data-testid="home-page" className="fade-up flex flex-col gap-6 py-8">
        <div className="mx-auto w-full max-w-[240px]"><LampIllustration /></div>
        <h1 className="text-center text-4xl leading-tight">{WELCOME_HEADING}</h1>
        <p className="text-center font-display text-lg leading-relaxed text-primary">{WELCOME_INVITATION}</p>
        <p className="text-center text-base leading-relaxed">{HOME_ABOUT}</p>
        <KeptCheckBack />
        <Button asChild size="xl" className="min-h-14 w-full text-lg"><Link to="/questions" onClick={() => clearPath()}>{HOME_START}</Link></Button>
        <nav className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <Link to="/ask" className={QUIET}>{PATH_ASK_OWN}</Link>
          <Link to="/examples" className={QUIET}>{PATH_EXPLORE_SHORT}</Link>
          <Link to="/how" className={QUIET}>{HOW_TITLE}</Link>
        </nav>
      </section>
    </AppShell>
  );
}
