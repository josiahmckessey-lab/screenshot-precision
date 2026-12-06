import { useEffect, useState } from "react";
import { Link, useLocation } from "@tanstack/react-router";
import { Phone, MessageCircle, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { BACK_TO_LIBRARY, CRISIS_TEXT, CRISIS_TOP_LABEL } from "@/lib/brand";

// Marks the history entry added while the crisis panel is open, so the browser
// back button closes the panel instead of leaving the screen it was opened on.
const CRISIS_HISTORY_KEY = "crisisHelpOpen";
const CRISIS_OPEN_EVENT = "gift-crisis-open";

/** Opens the top bar crisis help from elsewhere on the page, such as the menu. */
export function openCrisisHelp() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(CRISIS_OPEN_EVENT));
}

export function CrisisPanel({ text = CRISIS_TEXT }: { text?: string }) {
  // The link to the Safety page is pointless once the visitor is already on it.
  const onSafetyPage = useLocation().pathname === "/safety";
  return (
    <section
      aria-label="Crisis help"
      className="space-y-4 border-l-4 border-clay bg-crisis p-5 text-crisis-foreground"
    >
      <p className="text-lg leading-relaxed">{text}</p>
      <div className="flex flex-wrap gap-2">
        <Button asChild variant="quiet">
          <a href="tel:988"><Phone />Call 988</a>
        </Button>
        <Button asChild variant="quiet">
          <a href="sms:988"><MessageCircle />Text 988</a>
        </Button>
        <Button asChild variant="quiet">
          <a href="tel:911"><Phone />Call 911</a>
        </Button>
      </div>
      {!onSafetyPage && (
        <Button asChild variant="link" className="h-auto p-0">
          <Link to="/safety">Safety page<ArrowUpRight /></Link>
        </Button>
      )}
    </section>
  );
}

/** `top` is the small text link in the top bar of every page; it also answers `openCrisisHelp`. */
export function CrisisButton({ className = "", top = false }: { className?: string; top?: boolean } = {}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!top) return;
    const onOpen = () => change(true);
    window.addEventListener(CRISIS_OPEN_EVENT, onOpen);
    return () => window.removeEventListener(CRISIS_OPEN_EVENT, onOpen);
  });

  // Browser back closes the panel and leaves the person on the screen they were on.
  useEffect(() => {
    const onPopState = () => setOpen(false);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  function change(next: boolean) {
    if (next === open) return;
    setOpen(next);
    if (next) {
      window.history.pushState({ ...(window.history.state ?? {}), [CRISIS_HISTORY_KEY]: true }, "");
    } else if (window.history.state?.[CRISIS_HISTORY_KEY]) {
      window.history.back();
    }
  }

  return (
    <>
      {top
        ? <button type="button" onClick={() => change(true)}
            className={`inline-flex min-h-11 items-center whitespace-nowrap px-2 text-sm font-medium text-clay underline underline-offset-4 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring ${className}`}>
            {CRISIS_TOP_LABEL}
          </button>
        : <Button variant="crisis" onClick={() => change(true)} className={`h-11 px-3 ${className}`}>
            <Phone />
            Crisis help
          </Button>}
      <Dialog open={open} onOpenChange={change}>
        <DialogContent className="max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Crisis help</DialogTitle>
          </DialogHeader>
          <CrisisPanel />
          <DialogClose asChild>
            <Button variant="link" className="h-auto w-fit justify-start p-0 text-base">
              {BACK_TO_LIBRARY}
            </Button>
          </DialogClose>
        </DialogContent>
      </Dialog>
    </>
  );
}
