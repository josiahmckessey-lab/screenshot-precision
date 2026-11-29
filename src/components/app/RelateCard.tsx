import { Link } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { NOTE_AI_CAPTION, NOTE_SOURCES_BUTTON, RELATE_SHARED_LABEL, relateHeading, relateOpen } from "@/lib/brand";
import type { RelateNote } from "@/lib/relate";

/** How the page being read relates to another topic: one checked AI note, or the two stored sentences. */
export function RelateCard({ note, currentTitle }: { note: RelateNote; currentTitle: string }) {
  const { other } = note;
  return <section data-testid="relate-card" aria-live="polite" className="space-y-3 rounded-2xl border bg-card p-5 text-card-foreground">
    <h2 className="font-display text-xl leading-snug">{relateHeading(other.title)}</h2>
    {note.note !== null ? <>
      <p className="text-lg leading-relaxed">{note.note}</p>
      <p className="text-sm text-muted-foreground">{NOTE_AI_CAPTION}</p>
      <Collapsible>
        <CollapsibleTrigger className="inline-flex min-h-11 items-center text-sm text-muted-foreground underline underline-offset-4">{NOTE_SOURCES_BUTTON}</CollapsibleTrigger>
        <CollapsibleContent>
          <ul className="space-y-4 pt-2">
            {note.from.map((source) => <li key={`${source.topic_number}-${source.line}`} className="space-y-1">
              <p className="leading-relaxed">{source.line}</p>
              <p className="text-sm text-muted-foreground">{source.sure_label}</p>
            </li>)}
          </ul>
        </CollapsibleContent>
      </Collapsible>
    </> : <div data-testid="relate-stored" className="space-y-3">
      {[currentTitle, other.title].map((title, index) => <div key={index} className="space-y-1">
        <p className="text-sm text-muted-foreground">{title}</p>
        <p className="text-lg leading-relaxed">{note.sentences[index]}</p>
      </div>)}
      {note.shared.length > 0 && <div className="space-y-1">
        <p className="text-sm text-muted-foreground">{RELATE_SHARED_LABEL}</p>
        <p className="leading-relaxed">{note.shared.join(", ")}</p>
      </div>}
    </div>}
    <Button asChild variant="outline" className="h-auto min-h-12 w-full justify-start whitespace-normal rounded-2xl px-5 py-3 text-left text-base">
      <Link to="/topic/$slug" params={{ slug: other.slug }}>{relateOpen(other.title)}</Link>
    </Button>
  </section>;
}
