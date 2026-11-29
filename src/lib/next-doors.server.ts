// Server only: asks the sorter's model to order a few stored pages.
// It receives tapped tokens plus stored titles and home lines. No typed text exists here, and nothing is logged.
import { DEFAULT_MATCH_DAILY_CAP } from "./match-topics";
import { askTopicModel, createPublicReadClient } from "./match-topics.server";
import { fallbackDoors, parseDoorsReply, type DoorsInput, type DoorsResult } from "./next-doors";

const DEFAULT_MODEL = "claude-haiku-5-5";
const DOORS_INSTRUCTION =
  "A reader is moving through one page of a library and has tapped a few choices. Pick which of the candidate pages to offer next. Reply with only a JSON list of up to 3 candidate numbers, best first, for example [4,2,7]. Use only the numbers given, with no repeats. Write nothing else.";
const DOORS_TOKENS = 60;
const DOORS_MODEL_TIMEOUT_MS = 3500;

/** Never throws: any failure, a reached cap or an unusable reply means the stored order. */
export async function pickNextDoors(input: DoorsInput): Promise<DoorsResult> {
  const fallback = fallbackDoors(input.candidates);
  try {
    const key = process.env["ANTHROPIC_API_KEY"];
    if (!key) return fallback;
    const client = createPublicReadClient();
    const pages = await client.from("library_pages").select("topic_number,title,home_line")
      .eq("status", "active").in("topic_number", input.candidates);
    if (pages.error) return fallback;
    const rows = input.candidates.flatMap((number) => (pages.data ?? []).filter((page) => page.topic_number === number));
    if (rows.length === 0) return fallback;

    // Same daily cap and model setting as the sorter. At the cap nothing is sent anywhere.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const capRow = await supabaseAdmin.from("app_config").select("value").eq("key", "match_topic_daily_cap").maybeSingle();
    const cap = !capRow.error && typeof capRow.data?.value === "number" ? capRow.data.value : DEFAULT_MATCH_DAILY_CAP;
    const counted = await supabaseAdmin.rpc("record_match_call");
    if (typeof counted.data !== "number" || counted.data > cap) return fallback;
    const modelRow = await supabaseAdmin.from("app_config").select("value").eq("key", "model_match_topics").maybeSingle();
    const model = !modelRow.error && typeof modelRow.data?.value === "string" ? modelRow.data.value : DEFAULT_MODEL;

    const reply = await askTopicModel(
      key, model, DOORS_INSTRUCTION,
      `Taps: ${input.trail.length ? input.trail.join(", ") : "none"}\n\nCandidates:\n${rows.map((row) => `${row.topic_number}: ${row.title}. ${row.home_line}`).join("\n")}`,
      { maxTokens: DOORS_TOKENS, timeoutMs: DOORS_MODEL_TIMEOUT_MS, noThinking: true },
    );
    const picked = parseDoorsReply(reply, rows.map((row) => row.topic_number));
    return picked ? { picked, ai: true } : fallback;
  } catch {
    return fallback;
  }
}
