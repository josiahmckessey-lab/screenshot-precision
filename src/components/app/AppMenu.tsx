import { useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Link } from "@tanstack/react-router";
import { Menu, Phone, X } from "lucide-react";

import { openCrisisHelp } from "@/components/app/CrisisHelp";
import { SheetOverlay, SheetPortal } from "@/components/ui/sheet";
import {
  CRISIS_TOP_LABEL, HOME_BUTTON_TEXT, HOW_TITLE, PATH_WHY, HOME_LINK_TOPICS, MENU_CLOSE, MENU_ITEM_ABOUT, MENU_ITEM_ASK, MENU_ITEM_GUIDE,
  MENU_ITEM_PRIVACY, MENU_ITEM_QUESTIONS, MENU_LABEL, PATH_EXPLORE, REFERENCES_FOOTER_LABEL, WELCOME_REPLAY,
} from "@/lib/brand";
import { clearWelcome } from "@/lib/welcome";

const ITEM = "flex min-h-12 w-full items-center rounded-xl px-3 text-left text-xl hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";
const ICON = "inline-flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring";

/** The one menu: every page outside the reading flow is reached from this sheet. */
export function AppMenu() {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger aria-label={MENU_LABEL} className={ICON}><Menu aria-hidden="true" className="size-6" /></Dialog.Trigger>
      <SheetPortal>
        <SheetOverlay />
        <Dialog.Content aria-describedby={undefined} data-testid="app-menu"
          className="fixed inset-y-0 right-0 z-50 flex w-[88vw] max-w-sm flex-col border-l bg-background p-5 pt-[max(1.25rem,env(safe-area-inset-top))] shadow-lg duration-300 data-[state=closed]:animate-out data-[state=open]:animate-in data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right motion-reduce:animate-none">
          <div className="flex items-center justify-between gap-3 pb-3">
            <Dialog.Title className="px-3 font-display text-2xl">{MENU_LABEL}</Dialog.Title>
            <Dialog.Close aria-label={MENU_CLOSE} className={ICON}><X aria-hidden="true" className="size-6" /></Dialog.Close>
          </div>
          <nav aria-label={MENU_LABEL} className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto">
            <Link to="/home" onClick={close} className={ITEM}>{HOME_BUTTON_TEXT}</Link>
            <Link to="/questions" onClick={close} className={ITEM}>{MENU_ITEM_QUESTIONS}</Link>
            <Link to="/ask" onClick={close} className={ITEM}>{MENU_ITEM_ASK}</Link>
            <Link to="/examples" onClick={close} className={ITEM}>{PATH_EXPLORE}</Link>
            <Link to="/how" onClick={close} className={ITEM}>{HOW_TITLE}</Link>
            <Link to="/why" onClick={close} className={ITEM}>{PATH_WHY}</Link>
            <Link to="/about" hash="topics" onClick={close} className={ITEM}>{HOME_LINK_TOPICS}</Link>
            <Link to="/references" onClick={close} className={ITEM}>{REFERENCES_FOOTER_LABEL}</Link>
            <Link to="/guide" onClick={close} className={ITEM}>{MENU_ITEM_GUIDE}</Link>
            <Link to="/about" onClick={close} className={ITEM}>{MENU_ITEM_ABOUT}</Link>
            <Link to="/privacy" onClick={close} className={ITEM}>{MENU_ITEM_PRIVACY}</Link>
            <Link to="/welcome" search={{ s: "welcome" }} onClick={() => { clearWelcome(); close(); }} className={ITEM}>{WELCOME_REPLAY}</Link>
          </nav>
          {/* Set apart at the bottom: opens the same crisis help as the top bar link, which also leads to the safety page. */}
          <div className="shrink-0 border-t pt-4">
            <button type="button" onClick={() => { close(); openCrisisHelp(); }} className={`${ITEM} min-h-14 gap-3 bg-crisis text-crisis-foreground`}>
              <Phone aria-hidden="true" className="size-5" />{CRISIS_TOP_LABEL}
            </button>
          </div>
        </Dialog.Content>
      </SheetPortal>
    </Dialog.Root>
  );
}
