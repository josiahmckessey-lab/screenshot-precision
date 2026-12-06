import { createFileRoute, Link } from "@tanstack/react-router";

import { AppShell } from "@/components/app/AppShell";
import { Button } from "@/components/ui/button";
import { APP_DESCRIPTION, APP_NAME, HOW_BACK, HOW_TEXT, HOW_TITLE } from "@/lib/brand";

export const Route = createFileRoute("/how")({
  head: () => {
    const title = `${HOW_TITLE} | ${APP_NAME}`;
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
  component: HowPage,
});

function HowPage() {
  return <AppShell><article className="space-y-6 py-8">
    <h1 className="text-4xl leading-tight">{HOW_TITLE}</h1>
    <p className="font-display text-lg leading-relaxed">{HOW_TEXT}</p>
    <div className="pt-2"><Button asChild className="min-h-12 px-6 text-base"><Link to="/questions">{HOW_BACK}</Link></Button></div>
  </article></AppShell>;
}
