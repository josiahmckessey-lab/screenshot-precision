import { Link, useLocation } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { Home } from "lucide-react";
import { Button } from "@/components/ui/button";

import { APP_NAME, FIND_GUIDE, HOME_BUTTON_LABEL, HOME_BUTTON_TEXT, REFERENCES_FOOTER_LABEL, TOPIC_FOOTER } from "@/lib/brand";
import { BackButton } from "./BackButton";
import { CrisisButton } from "./CrisisHelp";
import { FollowBox } from "./FollowBox";
import { LampMark } from "./LampIllustration";

export function Wordmark({ showLamp = true }: { showLamp?: boolean } = {}) {
  return (
    <span className="inline-flex items-center gap-2.5">
      {showLamp ? <LampMark /> : <span aria-hidden="true" className="size-8 shrink-0" />}
      <span className="font-display text-xl tracking-tight">{APP_NAME}</span>
    </span>
  );
}

// Shared safety help stays at the foot of the content, outside the reading lane.
export function AppShell({ children, hideBack = false, hideFooter = false, hideHome = false, crisisOnly = false, hideFollow = false }: { children: ReactNode; hideBack?: boolean; hideFooter?: boolean; hideHome?: boolean; crisisOnly?: boolean; hideFollow?: boolean }) {
  const pathname = useLocation({ select: (location) => location.pathname });
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-6 pb-[calc(2.5rem+var(--follow-bar,0px))] pt-[max(1.25rem,env(safe-area-inset-top))]">
      <header className="flex h-[71.8px] shrink-0 items-center justify-between gap-2 py-3">
        {pathname !== "/" && (
          <Link to="/" aria-label={`${APP_NAME} home`} className="inline-flex items-center">
            <LampMark />
          </Link>
        )}
        {!hideHome && pathname !== "/" && (
          <Button asChild variant="ghost" className="min-h-[44px] min-w-[44px] rounded-full px-3 text-base">
            <Link to="/" aria-label={HOME_BUTTON_LABEL}><Home aria-hidden="true" />{HOME_BUTTON_TEXT}</Link>
          </Button>
        )}
      </header>
      {!hideBack && pathname !== "/" && <div className="flex justify-start"><BackButton /></div>}
      <main className="flex flex-1 flex-col">
        <div key={pathname} className="page-enter flex flex-1 flex-col">
          {children}
        </div>
      </main>
      {!hideFooter && (
      <footer className="space-y-3 pt-10 text-base">
        <div className="flex justify-start"><CrisisButton className="min-h-12" /></div>
        {!crisisOnly && <>
        <div className="flex flex-wrap gap-x-6 gap-y-3">
          <Link to="/about" className="inline-flex min-h-12 items-center underline underline-offset-4">About</Link>
          <Link to="/privacy" className="inline-flex min-h-12 items-center underline underline-offset-4">Privacy</Link>
          <Link to="/references" className="inline-flex min-h-12 items-center underline underline-offset-4">{REFERENCES_FOOTER_LABEL}</Link>
          <Link to="/guide" className="inline-flex min-h-12 items-center underline underline-offset-4">{FIND_GUIDE}</Link>
        </div>
        <p className="text-sm text-muted-foreground">{TOPIC_FOOTER}</p>
        </>}
      </footer>
      )}
      <FollowBox hidden={hideFooter || hideFollow} />
    </div>
  );
}
