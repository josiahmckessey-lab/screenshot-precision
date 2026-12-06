import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";

import { APP_DESCRIPTION, APP_PREVIEW_TITLE } from "@/lib/brand";
import { welcomeDone } from "@/lib/welcome";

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
  component: Start,
});

// "/" never shows a page of its own. The answer is on the device, so it is read after the page loads:
// the welcome on a first visit, the questions after it.
function Start() {
  const navigate = useNavigate();
  useEffect(() => {
    if (welcomeDone()) void navigate({ to: "/questions", replace: true });
    else void navigate({ to: "/welcome", search: { s: "welcome" }, replace: true });
  }, [navigate]);
  return null;
}
