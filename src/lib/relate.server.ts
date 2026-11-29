// Server only: loads the stored lines for two topics and makes the one call that may write
// a short note on how they relate. Only stored library text is sent; the typed line is not.
// Nothing here is written to a log.

import { readLensLines } from "./acknowledge";
import { askTopicModel, createPublicReadClient } from "./match-topics.server";
import { hasCrisisPhrase } from "./question-match";
import { buildRelate, readLensRefs, type RelateNote, type RelatePage, type RelateRequest } from "./relate";

const RELATE_INSTRUCTION =
  "Two pictures from a small library are given, each with one sentence and its stored research lines. Write one note of at most 2 sentences and 45 words that says what thread the two pictures share, using only the supplied sentences and lines. Use a person's name only when it appears in the supplied text or in the shared names. Refer to the library only as \"this library\" or \"this library's model\". Never use I, we, our, my, let's. No dashes or hyphens, no digits, no advice, no diagnosis, no page titles, no names or claims that are not in the supplied text. Plain text only.";
const RELATE_APART =
  "These two pictures share no names and no field. Say plainly that the two pictures rest on different research, and name one thing each rests on, from the lines.";
// Without a thinking step the model tends to run long, so the limit is repeated last and set a little under the fence.
const RELATE_REMINDER = "Write the note now: two short sentences, each under 15 words, 28 words or fewer in total. Name the shared thread and stop. Never join two words with a hyphen. Do not mention the lines or the note itself.";
const RELATE_TOKENS = 200;
const RELATE_TIMEOUT_MS = 5000;

export function relateRequest({ first, second, sentences, names, apart }: RelateRequest): string {
  const block = (label: string, sentence: string, lines: RelateRequest["first"]) => `${label}: ${sentence}\nLines:\n${lines.map((line) => line.line).join("\n")}`;
  return [
    block("First picture", sentences[0], first),
    block("Second picture", sentences[1], second),
    `Shared names: ${names.length ? names.join(", ") : "none"}`,
    ...(apart ? [RELATE_APART] : []),
    RELATE_REMINDER,
  ].join("\n\n");
}

export type RelateCall = { key: string; model: string; underCap: () => Promise<boolean> };

/** Never throws: any failure means the stored sentences are shown, or nothing when they cannot be read. */
export async function composeRelate(input: { text: string; current: RelatePage; other: RelatePage; call: RelateCall | null }): Promise<RelateNote | null> {
  try {
    const { call } = input;
    const rows = await createPublicReadClient().from("library_lenses").select("topic_number,lens,line,sure_label,ref_keys")
      .eq("status", "active").in("topic_number", [input.current.topic_number, input.other.topic_number]);
    const data: unknown = rows.error ? [] : rows.data;
    return await buildRelate(
      { crisis: hasCrisisPhrase(input.text), current: input.current, other: input.other, lines: readLensLines(data), refs: readLensRefs(data) },
      call && (async (request) => {
        // Counted against the same daily cap as the sorter.
        if (!(await call.underCap())) throw new Error("capped");
        return askTopicModel(call.key, call.model, RELATE_INSTRUCTION, relateRequest(request), { maxTokens: RELATE_TOKENS, timeoutMs: RELATE_TIMEOUT_MS, noThinking: true });
      }),
    );
  } catch {
    return null;
  }
}
