import { useEffect, useState } from "react";
import { createFileRoute, useLocation, useRouter, type ErrorComponentProps } from "@tanstack/react-router";

import { AppShell } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { APP_DESCRIPTION, APP_NAME, REFERENCES_HEADING, REFERENCES_INTRO, REFERENCES_LABELS_NOTE } from "@/lib/brand";
import { hashTopic, loadReferences, referenceHash, sourceParts } from "@/lib/references";

export const Route = createFileRoute("/references")({
  loader: () => loadReferences(),
  head: () => ({
    meta: [
      { title: `${REFERENCES_HEADING} — ${APP_NAME}` },
      { name: "description", content: APP_DESCRIPTION },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: `${REFERENCES_HEADING} — ${APP_NAME}` },
      { property: "og:description", content: APP_DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ReferencesPage,
  errorComponent: ReferencesError,
  notFoundComponent: () => <AppShell><p className="py-8 text-lg">This page is not in the library.</p></AppShell>,
});

function ReferencesError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <AppShell>
      <div className="space-y-4 py-8" role="alert">
        <p className="text-lg">{error instanceof Error ? error.message : "Something went wrong."}</p>
        <Button onClick={() => { router.invalidate(); reset(); }}>Try again</Button>
      </div>
    </AppShell>
  );
}

function ReferencesPage() {
  const topics = Route.useLoaderData();
  const hash = useLocation({ select: (location) => location.hash });
  const [open, setOpen] = useState<number[]>([]);
  // A link that names a topic opens that section and brings it into view.
  useEffect(() => {
    const number = hashTopic(hash);
    if (number === null) return;
    setOpen((now) => (now.includes(number) ? now : [...now, number]));
    document.getElementById(referenceHash(number))?.scrollIntoView?.({ block: "start" });
  }, [hash]);
  return (
    <AppShell>
      <article className="space-y-6 py-8">
        <h1 className="text-4xl">{REFERENCES_HEADING}</h1>
        <p className="text-lg leading-relaxed text-muted-foreground">{REFERENCES_INTRO}</p>
        <p className="text-base leading-relaxed text-muted-foreground">{REFERENCES_LABELS_NOTE}</p>
        <div className="space-y-4">
          {topics.map((topic) => (
            <Collapsible key={topic.topic_number} id={referenceHash(topic.topic_number)} open={open.includes(topic.topic_number)}
              onOpenChange={(next) => setOpen((now) => (next ? [...now, topic.topic_number] : now.filter((n) => n !== topic.topic_number)))}
              className="scroll-mt-4 rounded-2xl border p-5">
              <h2>
                <CollapsibleTrigger className="min-h-12 w-full text-left font-display text-xl leading-snug underline-offset-4 hover:underline">
                  {topic.topic_number}. {topic.title}
                </CollapsibleTrigger>
              </h2>
              <CollapsibleContent>
                <ul className="space-y-5 pt-4">
                  {topic.sources.map((row) => (
                    <li key={row.position} className="space-y-1">
                      <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                        <span className="min-w-0 text-lg font-medium">{row.claim}</span>
                        <span className="rounded-full border border-border px-3 py-0.5 text-sm text-muted-foreground">{row.label}</span>
                      </p>
                      <p className="text-base leading-relaxed text-muted-foreground">
                        {sourceParts(row.source).map((part, i) => (part.italic ? <em key={i}>{part.text}</em> : <span key={i}>{part.text}</span>))}
                      </p>
                    </li>
                  ))}
                </ul>
              </CollapsibleContent>
            </Collapsible>
          ))}
        </div>
      </article>
    </AppShell>
  );
}
