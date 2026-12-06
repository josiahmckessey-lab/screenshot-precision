import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import {
  BACK_LABEL, WELCOME_AGE_LINE, WELCOME_BE_CURIOUS, WELCOME_BEGIN, WELCOME_ENTER, WELCOME_HEADING_TEXT, WELCOME_INVITE_QUESTION, WELCOME_INVITE_TEXT,
  WELCOME_LOOK_AROUND, WELCOME_NO, WELCOME_NO1_TEXT, WELCOME_NO2_TEXT, WELCOME_NO2_TITLE, WELCOME_NOT_YET, WELCOME_SKIP, WELCOME_SOFT_TEXT, WELCOME_YES,
  WELCOME_YES1_BUTTON, WELCOME_YES1_TEXT, WELCOME_YES2_TEXT, WELCOME_YES2_TITLE,
} from "@/lib/brand";
import { clearPath } from "@/lib/path";
import { confirmAdult, markWelcomeDone, WELCOME_BACK, type WelcomeStep } from "@/lib/welcome";

const QUIET = "inline-flex min-h-11 items-center text-left text-base text-muted-foreground underline underline-offset-4";
const BIG = "h-auto min-h-14 w-full whitespace-normal px-6 py-3 text-lg";

function Go({ to, children, variant = "calm" }: { to: WelcomeStep; children: ReactNode; variant?: "calm" | "outline" }) {
  return <Button asChild variant={variant} size="xl" className={BIG}><Link to="/welcome" search={{ s: to }}>{children}</Link></Button>;
}
function Text({ title, lines }: { title?: string; lines: readonly string[] }) {
  return <div className="space-y-5">
    {title && <h1 className="text-3xl leading-snug">{title}</h1>}
    {lines.map((line, index) => !title && index === 0
      ? <h1 key={line} className="font-display text-2xl font-medium leading-relaxed">{line}</h1>
      : <p key={line} className="text-xl leading-relaxed">{line}</p>)}
  </div>;
}

/** One screen of the opening flow. `adult` is null until the device answer is read. */
export function WelcomeFlow({ step: asked, adult }: { step: WelcomeStep; adult: boolean | null }) {
  // Nothing past the first screen shows before the enter link is tapped.
  const step: WelcomeStep = adult ? asked : "welcome";
  if (adult === null && asked !== "welcome") return null;
  const back = WELCOME_BACK[step];
  // Both paths end at the first question card on the home.
  const begin = <Button asChild variant="calm" size="xl" className={BIG}><Link to="/questions" onClick={() => { markWelcomeDone(); clearPath(); }}>{WELCOME_BEGIN}</Link></Button>;

  return <section key={step} data-testid={`welcome-${step}`} className="page-enter flex flex-1 flex-col justify-center gap-8 py-8">
    {back && <Link to="/welcome" search={{ s: back }} className={`${QUIET} self-start`}>{BACK_LABEL}</Link>}

    {step === "welcome" && <>
      <h1 className="text-5xl">{WELCOME_HEADING_TEXT}</h1>
      <div className="space-y-3">
        <Link to="/welcome" search={{ s: "invite" }} onClick={confirmAdult}
          className="inline-flex min-h-12 items-center font-display text-2xl underline underline-offset-4">{WELCOME_ENTER}</Link>
        <p className="text-sm text-muted-foreground">{WELCOME_AGE_LINE}</p>
      </div>
    </>}

    {step === "invite" && <>
      <Text lines={[WELCOME_INVITE_TEXT, WELCOME_INVITE_QUESTION]} />
      <div className="grid grid-cols-2 gap-3"><Go to="yes1" variant="outline">{WELCOME_YES}</Go><Go to="no1" variant="outline">{WELCOME_NO}</Go></div>
    </>}

    {step === "yes1" && <>
      <Text lines={WELCOME_YES1_TEXT} />
      <Go to="yes2">{WELCOME_YES1_BUTTON}</Go>
      <Link to="/home" onClick={markWelcomeDone} className={`${QUIET} mt-6 self-center text-center`}>{WELCOME_SKIP}</Link>
    </>}
    {step === "yes2" && <><Text title={WELCOME_YES2_TITLE} lines={[WELCOME_YES2_TEXT]} />{begin}</>}

    {step === "no1" && <>
      <Text lines={WELCOME_NO1_TEXT} />
      <div className="grid gap-3 sm:grid-cols-2"><Go to="no2" variant="outline">{WELCOME_BE_CURIOUS}</Go><Go to="no_soft" variant="outline">{WELCOME_NOT_YET}</Go></div>
    </>}
    {step === "no_soft" && <>
      <Text lines={[WELCOME_SOFT_TEXT]} />
      <Button asChild variant="calm" size="xl" className={BIG}><Link to="/home" onClick={markWelcomeDone}>{WELCOME_LOOK_AROUND}</Link></Button>
    </>}
    {step === "no2" && <><Text title={WELCOME_NO2_TITLE} lines={[WELCOME_NO2_TEXT]} />{begin}</>}
  </section>;
}
