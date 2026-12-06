import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useLocation,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, useRef, useState, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Toaster } from "@/components/ui/sonner";
import { AppShell } from "@/components/app/AppShell";
import { InstallHintProvider } from "@/components/app/InstallHint";
import { markWelcomeDone, needsWelcome, pastWelcome, readAdult, welcomeDone, WELCOME_EVENT } from "@/lib/welcome";
import { APP_DESCRIPTION, APP_NAME, APP_PREVIEW_TITLE } from "@/lib/brand";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">Page not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">
          This page does not exist or has moved.
        </p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Go home
          </Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong. Trying again or going home may help.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Never add og:image or twitter:image here: every page without its own would inherit it.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: APP_PREVIEW_TITLE },
      { name: "description", content: APP_DESCRIPTION },
      { property: "og:title", content: APP_PREVIEW_TITLE },
      { property: "og:description", content: APP_DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "theme-color", content: "#1B1511" },
      { name: "apple-mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: APP_NAME },
      { name: "apple-mobile-web-app-status-bar-style", content: "black" },
      { name: "robots", content: "noindex" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      { rel: "manifest", href: "/manifest.webmanifest" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const pathname = useLocation({ select: (l) => l.pathname });
  const router = useRouter();
  // Both are null or false until the device's own answers are read (after hydration).
  const [adult, setAdult] = useState<boolean | null>(null);
  const [done, setDone] = useState(false);
  const previous = useRef(pathname);
  useEffect(() => {
    const read = () => { setAdult(readAdult()); setDone(welcomeDone()); };
    read();
    window.addEventListener(WELCOME_EVENT, read);
    return () => window.removeEventListener(WELCOME_EVENT, read);
  }, []);
  useEffect(() => {
    if (adult === null) return;
    const from = previous.current;
    previous.current = pathname;
    // Being on any page past the opening, or leaving the welcome flow, counts as having seen it.
    // Checked once per page, so a replay link that clears the key is not undone before it leaves.
    if (adult && !welcomeDone() && (pastWelcome(pathname, adult) || (from === "/welcome" && pathname !== "/welcome"))) markWelcomeDone();
  }, [pathname, adult]);
  useEffect(() => {
    if (adult === null) return;
    // The key is read again here so a mark made a moment ago is not missed.
    if (needsWelcome(pathname, adult, done || welcomeDone())) void router.navigate({ to: "/welcome", search: { s: "welcome" }, replace: true });
  }, [pathname, adult, done, router]);
  // The safety page and the welcome flow are always reachable.
  const open = pathname === "/safety" || pathname === "/welcome" || (adult === true && !needsWelcome(pathname, adult, done));

  return (
    <QueryClientProvider client={queryClient}>
      <InstallHintProvider>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      {open ? <Outlet /> : <AppShell hideBack hideFooter hideHome>{null}</AppShell>}
      <Toaster position="top-center" />
      </InstallHintProvider>
    </QueryClientProvider>
  );
}
