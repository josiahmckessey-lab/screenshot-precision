import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { AppShell } from "@/components/app/AppShell";
import { WHY_ASK_BUTTON, WHY_EXPLORE_BUTTON, WHY_HEADING, WHY_PARAGRAPHS, WHY_WALK_BUTTON } from "@/content/about";
import { APP_DESCRIPTION, APP_NAME } from "@/lib/brand";

export const Route = createFileRoute("/why")({
  head: () => {
    const title = `${WHY_HEADING} | ${APP_NAME}`;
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
  component: WhyPage,
});

function WhyPage() {
  return <AppShell><article className="space-y-6 py-8">
    <h1 className="text-4xl leading-tight">{WHY_HEADING}</h1>
    {WHY_PARAGRAPHS.map((paragraph) => <p key={paragraph} className="font-display text-lg leading-relaxed">{paragraph}</p>)}
    <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:flex-wrap">
      <Button asChild className="min-h-12 px-6 text-base"><Link to="/ask">{WHY_ASK_BUTTON}</Link></Button>
      <Button asChild variant="outline" className="min-h-12 rounded-full px-6 text-base"><Link to="/examples">{WHY_EXPLORE_BUTTON}</Link></Button>
      <Button asChild variant="outline" className="min-h-12 rounded-full px-6 text-base"><Link to="/walk">{WHY_WALK_BUTTON}</Link></Button>
    </div>
  </article></AppShell>;
}
