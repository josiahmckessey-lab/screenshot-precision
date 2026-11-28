// Server-only: loads stored field lines and makes the one call that may write a short note.
// The question and the reply are never written to a log.

import { LENS_LABELS } from "@/lib/brand";
import { buildNote, NOTE_QUESTION_CHARS, readLensLines, type IdeasNote, type LensKey, type LensLine } from "./acknowledge";
import { pickTopicNumbers } from "./match-topics";
import { askTopicModel, createPublicReadClient } from "./match-topics.server";
import { hasCrisisPhrase, lensesFromText } from "./question-match";

const NOTE_INSTRUCTION =
  "Write one note of at most 2 sentences and 45 words that tells the reader which field their question comes from and how this library's model uses that field, using only the supplied lines. Refer to the library only as \"this library\" or \"this library's model\". Never use I, we, our, my, let's. No dashes or hyphens, no digits, no advice, no diagnosis, no answer to the question, no names or claims that are not in the lines. Plain text only.";
// Without a thinking step the model tends to run long, so the limit is repeated last and set a little under the fence.
const NOTE_REMINDER = "Write the note now, as one or two short sentences of 35 words or fewer in total. Do not mention the lines or the note itself.";
const NOTE_TOKENS = 200;
const NOTE_TIMEOUT_MS = 5000;

type PublicClient = ReturnType<typeof createPublicReadClient>;

export async function loadLensLines(client: PublicClient, matches: number[], lenses: LensKey[]): Promise<LensLine[]> {
  const { data, error } = await client
    .from("library_lenses")
    .select("topic_number,lens,line,sure_label")
    .eq("status", "active")
    .in("topic_number", matches)
    .in("lens", lenses);
  return error ? [] : readLensLines(data);
}

/** What the sorter learned, plus what is needed to make the one extra call. */
export type NoteRequest = {
  text: string;
  sorted: { ok: boolean; matches: number[]; lenses: LensKey[]; crisis: boolean };
  /** Present only when the sorter itself ran, so a call is allowed. */
  call: { key: string; model: string; underCap: () => Promise<boolean> } | null;
};

/** Never throws: any failure simply means no note. */
export async function composeNote({ text, sorted, call }: NoteRequest): Promise<IdeasNote | null> {
  try {
    if (sorted.crisis || hasCrisisPhrase(text)) return null;
    const client = createPublicReadClient();
    let matches = sorted.ok ? sorted.matches : [];
    if (!matches.length) {
      // Same choice the device makes when the sorter gives nothing usable.
      const pages = await client.from("library_pages").select("topic_number").eq("status", "active");
      if (pages.error) return null;
      matches = pickTopicNumbers(null, text, (pages.data ?? []).map((row) => row.topic_number));
    }
    const lenses = sorted.ok && sorted.lenses.length ? sorted.lenses : lensesFromText(text);
    return await buildNote({ crisis: false, matches, lenses }, {
      loadLines: (topics, keys) => loadLensLines(client, topics, keys),
      write: call && (async (lens, lines) => {
        // Counted against the same daily cap as the sorter.
        if (!(await call.underCap())) throw new Error("capped");
        return askTopicModel(
          call.key,
          call.model,
          NOTE_INSTRUCTION,
          `Field: ${LENS_LABELS[lens].toLowerCase()}\n\nQuestion:\n${text.slice(0, NOTE_QUESTION_CHARS)}\n\nLines:\n${lines.map((line) => line.line).join("\n")}\n\n${NOTE_REMINDER}`,
          { maxTokens: NOTE_TOKENS, timeoutMs: NOTE_TIMEOUT_MS, noThinking: true },
        );
      }),
    });
  } catch {
    return null;
  }
}
