// Server only: asks the sorter's model where one typed line belongs.
// The reply is reduced to a fixed intent and an optional field key. The line and the reply are never logged or stored.
import { parseFollowReply, type FollowInput, type FollowReply } from "./follow-along";
import { DEFAULT_MATCH_DAILY_CAP } from "./match-topics";
import { askTopicModel, createPublicReadClient } from "./match-topics.server";

const DEFAULT_MODEL = "claude-haiku-5-5";
const FOLLOW_INSTRUCTION =
  'A reader of a small library typed one line into a box at the foot of a page. Decide what the line asks for. Reply with only JSON in this form: {"intent":"sources" or "deeper" or "try" or "new" or "guide" or "none","lens":field key}. sources: the reader wants the research or evidence behind the current page. deeper: the reader wants more explanation of the current page. try: the reader wants something practical to do about the current page. new: the line is a question, struggle, curiosity or thought of its own that may belong to another page. guide: the reader wants to reach or talk with a person. none: the line is not a request or a question at all. Use sources, deeper or try only when listed as available. Include lens only when the line names a field of study, as one of: brain, mind, growth, together, thought, faith. Write nothing else. Do not answer the line.';
const FOLLOW_TOKENS = 40;
const FOLLOW_TIMEOUT_MS = 4000;

/** Never throws. At the daily cap nothing is sent anywhere. Any failure counts as a different question. */
export async function routeFollow(input: FollowInput): Promise<FollowReply> {
  try {
    const key = process.env["ANTHROPIC_API_KEY"];
    if (!key) return { intent: "new" };
    // Same daily cap and model setting as the sorter.
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const capRow = await supabaseAdmin.from("app_config").select("value").eq("key", "match_topic_daily_cap").maybeSingle();
    const cap = !capRow.error && typeof capRow.data?.value === "number" ? capRow.data.value : DEFAULT_MATCH_DAILY_CAP;
    const counted = await supabaseAdmin.rpc("record_match_call");
    if (typeof counted.data !== "number" || counted.data > cap) return { intent: "none", capped: true };
    const modelRow = await supabaseAdmin.from("app_config").select("value").eq("key", "model_match_topics").maybeSingle();
    const model = !modelRow.error && typeof modelRow.data?.value === "string" ? modelRow.data.value : DEFAULT_MODEL;

    let page = "none";
    if (input.topic_number !== null) {
      const row = await createPublicReadClient().from("library_pages").select("title,sentence")
        .eq("topic_number", input.topic_number).eq("status", "active").maybeSingle();
      if (!row.error && row.data) page = `${row.data.title}. ${row.data.sentence}`;
    }
    const reply = await askTopicModel(
      key, model, FOLLOW_INSTRUCTION,
      `Current page: ${page}\nAvailable: ${input.intents.length ? input.intents.join(", ") : "none"}\n\nTyped line:\n${input.text}`,
      { maxTokens: FOLLOW_TOKENS, timeoutMs: FOLLOW_TIMEOUT_MS, noThinking: true },
    );
    return parseFollowReply(reply, input.intents);
  } catch {
    return { intent: "new" };
  }
}
