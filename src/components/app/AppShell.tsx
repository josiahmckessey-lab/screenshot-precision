import { Link, useLocation } from "@tanstack/react-router";
import type { ReactNode } from "react";

import { APP_NAME } from "@/lib/brand";
import { AppMenu } from "./AppMenu";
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

// Home, the questions and the redirect at "/" have no Back link: the lamp and the menu lead home.
const NO_BACK = ["/", "/home", "/questions"];

// The top bar holds the lamp (inner pages), the crisis help link and the menu. Pages show only their own content below it.
// `bare` is the blank screen before the device answer is read; `hideMenu` is the welcome before the 18 or older answer.
export function AppShell({ children, hideBack = false, bare = false, hideMenu = false, hideFollow = false }: { children: ReactNode; hideBack?: boolean; bare?: boolean; hideMenu?: boolean; hideFollow?: boolean }) {
  const pathname = useLocation({ select: (location) => location.pathname });
  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-6 pb-[calc(2.5rem+var(--follow-bar,0px))] pt-[max(1.25rem,env(safe-area-inset-top))]">
      <header className="flex h-[71.8px] shrink-0 items-center gap-2 py-3">
        {pathname !== "/" && pathname !== "/home" && (
          <Link to="/home" aria-label={`${APP_NAME} home`} className="inline-flex items-center">
            <LampMark />
          </Link>
        )}
        {!bare && (
          <div className="ml-auto flex items-center gap-1">
            <CrisisButton top />
            {!hideMenu && <AppMenu />}
          </div>
        )}
      </header>
      {!hideBack && !NO_BACK.includes(pathname) && <div className="flex justify-start"><BackButton /></div>}
      <main className="flex flex-1 flex-col">
        <div key={pathname} className="page-enter flex flex-1 flex-col">
          {children}
        </div>
      </main>
      <FollowBox hidden={bare || hideFollow} />
    </div>
  );
}
