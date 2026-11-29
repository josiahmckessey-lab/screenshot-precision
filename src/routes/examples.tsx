import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { AppShell } from "@/components/app/AppShell";
import { STARTER_GROUPS, STARTER_QUESTIONS } from "@/content/starter-questions";
import { APP_DESCRIPTION, APP_NAME, EXAMPLES_ASK_LINK, EXAMPLES_TITLE, EXPLORE_SUB_START, EXPLORE_WALK_LINK, HOME_LINK_TOPICS, WALK_TITLE } from "@/lib/brand";

export const Route = createFileRoute("/examples")({
  head: () => {
    const title = `${EXAMPLES_TITLE} | ${APP_NAME}`;
    return {
      meta: [
        { title },
        { name: "description", content: APP_DESCRIPTION },
        { property: "og:title", content: title },
        { property: "og:description", content: APP_DESCRIPTION },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
        { name: "robots", content: "noindex, nofollow" },
      ],
    };
  },
  component: ExamplesPage,
});

function ExamplesPage() {
  return (
    <AppShell>
      <section className="space-y-6 py-4">
        <h1 className="text-4xl leading-tight">{EXAMPLES_TITLE}</h1>
        <p className="text-lg leading-relaxed text-muted-foreground">{EXPLORE_SUB_START}<Link to="/walk" className="underline underline-offset-4">{EXPLORE_WALK_LINK}</Link>.</p>
        {STARTER_GROUPS.map((group) => <section key={group} className="space-y-2">
        <h2 className="text-lg text-muted-foreground">{group}</h2>
        <ul className="divide-y divide-border">
          {STARTER_QUESTIONS.filter((question) => (question.group ?? "When something is hard") === group).map((question) => (
            <li key={question.text}>
              <Link to="/topic/$slug" params={{ slug: question.slug }} search={{}}
                className="flex min-h-12 w-full items-center justify-between gap-4 py-4 text-lg leading-relaxed underline underline-offset-4">
                <span>{question.text}</span><ArrowRight aria-hidden="true" className="size-5 shrink-0" />
              </Link>
            </li>
          ))}
        </ul>
        </section>)}
        <nav>
          <ul className="divide-y divide-border border-t border-border">
            <li><Link to="/walk" className="flex min-h-12 w-full items-center justify-between gap-4 py-4 text-lg leading-relaxed underline underline-offset-4"><span>{WALK_TITLE}</span><ArrowRight aria-hidden="true" className="size-5 shrink-0" /></Link></li>
            <li><Link to="/about" hash="topics" className="flex min-h-12 w-full items-center justify-between gap-4 py-4 text-lg leading-relaxed underline underline-offset-4"><span>{HOME_LINK_TOPICS}</span><ArrowRight aria-hidden="true" className="size-5 shrink-0" /></Link></li>
            <li><Link to="/ask" className="flex min-h-12 w-full items-center justify-between gap-4 py-4 text-lg leading-relaxed underline underline-offset-4"><span>{EXAMPLES_ASK_LINK}</span><ArrowRight aria-hidden="true" className="size-5 shrink-0" /></Link></li>
          </ul>
        </nav>
      </section>
    </AppShell>
  );
}