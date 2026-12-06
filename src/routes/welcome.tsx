import { createFileRoute, type SearchSchemaInput } from "@tanstack/react-router";
import { useEffect, useState } from "react";

import { AppShell } from "@/components/app/AppShell";
import { WelcomeFlow } from "@/components/app/WelcomeFlow";
import { APP_DESCRIPTION, APP_NAME, WELCOME_HEADING_TEXT } from "@/lib/brand";
import { readAdult, validateWelcomeSearch, WELCOME_BOX_STEPS, WELCOME_EVENT } from "@/lib/welcome";

const PAGE_TITLE = `${WELCOME_HEADING_TEXT.replace(".", "")}, ${APP_NAME}`;

export const Route = createFileRoute("/welcome")({
  validateSearch: (search: Record<string, unknown> & SearchSchemaInput) => validateWelcomeSearch(search),
  head: () => ({ meta: [
    { title: PAGE_TITLE },
    { name: "description", content: APP_DESCRIPTION },
    { property: "og:title", content: PAGE_TITLE },
    { property: "og:description", content: APP_DESCRIPTION },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: WelcomePage,
});

function WelcomePage() {
  const { s } = Route.useSearch();
  // null until the device answer is read, after the page is live.
  const [adult, setAdult] = useState<boolean | null>(null);
  useEffect(() => {
    const read = () => setAdult(readAdult());
    read();
    window.addEventListener(WELCOME_EVENT, read);
    return () => window.removeEventListener(WELCOME_EVENT, read);
  }, []);
  return <AppShell hideBack hideHome crisisOnly={adult !== true} hideFollow={WELCOME_BOX_STEPS.includes(s)}><WelcomeFlow step={s} adult={adult} /></AppShell>;
}
