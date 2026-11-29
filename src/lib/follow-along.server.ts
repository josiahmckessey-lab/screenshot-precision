// Server only: asks the sorter's model where one typed line belongs.
// The reply is reduced to a fixed intent, an optional field key and, for relate, one other topic number. The line and the reply are never logged or stored.
import { parseFollowReply, type FollowInput, type FollowReply } from "./follow-along";
import { DEFAULT_MATCH_DAILY_CAP } from "./match-topics";
import { askTopicModel, createPublicReadClient } from "./match-topics.server";
import { readRelatePages } from "./relate";
import { composeRelate } from "./relate.server";

const DEFAULT_MODEL = "claude-haiku-5-5";
const FOLLOW_INSTRUCTION =
  'A reader of a small library typed one line into a box at the foot of a page. Decide what the line asks for. Reply with only JSON in this form: {"intent":"sources" or "deeper" or "try" or "new" or "guide" or "none","lens":field key}. sources: the reader wants the research or evidence behind the current page. deeper: the reader wants more explanation of the current page. try: the reader wants something practical to do about the current page. new: the line is a question, struggle, curiosity or thought of its own that may belong to another page. guide: the reader wants to reach or talk with a person. none: the line is not a request or a question at all. Use sources, deeper or try only when listed as available. Include lens only when the line names a field of study, as one of: brain, mind, growth, together, thought, faith. Write nothing else. Do not answer the line.';
const RELATE_RULE =
  ' On this page one more intent is available: relate, written as {"intent":"relate","other":topic number}. Choose relate only when the line asks how this page connects to, compares with, or differs from another idea, and name which of the 20 listed topics it is closest to as other, a whole number from 1 to 20 that is not the current topic.';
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
    let pages: ReturnType<typeof readRelatePages> = [];
    if (input.topic_number !== null) {
      const client = createPublicReadClient();
      const row = await client.from("library_pages").select("title,sentence")
        .eq("topic_number", input.topic_number).eq("status", "active").maybeSingle();
      if (!row.error && row.data) page = `${row.data.title}. ${row.data.sentence}`;
      // The titles a line may be compared with. Without them relate is not offered.
      const all = await client.from("library_pages").select("topic_number,slug,title,sentence").eq("status", "active");
      pages = all.error ? [] : readRelatePages(all.data).sort((a, b) => a.topic_number - b.topic_number);
    }
    const current = pages.find((item) => item.topic_number === input.topic_number);
    const canRelate = Boolean(current) && pages.length > 1;
    const available = [...input.intents, ...(canRelate ? ["relate"] : [])];
    const reply = await askTopicModel(
      key, model, canRelate ? FOLLOW_INSTRUCTION + RELATE_RULE : FOLLOW_INSTRUCTION,
      `Current page: ${page}\nAvailable: ${available.length ? available.join(", ") : "none"}`
        + (canRelate ? `\nCurrent topic number: ${input.topic_number}\nTopics:\n${pages.map((item) => `${item.topic_number}. ${item.title}`).join("\n")}` : "")
        + `\n\nTyped line:\n${input.text}`,
      { maxTokens: FOLLOW_TOKENS, timeoutMs: FOLLOW_TIMEOUT_MS, noThinking: true },
    );
    const parsed = parseFollowReply(reply, input.intents, canRelate ? input.topic_number : null);
    if (parsed.intent !== "relate") return parsed;
    const other = pages.find((item) => item.topic_number === parsed.other);
    if (!current || !other) return { intent: "new" };
    const relate = await composeRelate({ text: input.text, current, other, call: { key, model, underCap: async () => {
      const again = await supabaseAdmin.rpc("record_match_call");
      return typeof again.data === "number" && again.data <= cap;
    } } });
    return relate ? { intent: "relate", other: other.topic_number, relate } : { intent: "new" };
  } catch {
    return { intent: "new" };
  }
}
