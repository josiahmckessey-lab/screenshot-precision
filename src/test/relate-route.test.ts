import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ ask: vi.fn(), config: vi.fn(), rpc: vi.fn(), pages: [] as unknown[], lenses: [] as unknown[] }));
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  let validate = (input: unknown): unknown => input;
  const builder = {
    inputValidator: (validator: (input: unknown) => unknown) => { validate = validator; return builder; },
    handler: (handler: (input: { data: unknown }) => unknown) => (input?: { data: unknown }) => handler({ data: validate(input?.data) }),
  };
  return builder;
} }));
vi.mock("@/lib/match-topics.server", () => ({
  askTopicModel: mocks.ask,
  createPublicReadClient: () => ({ from: (table: string) => {
    const rows = table === "library_pages" ? mocks.pages : mocks.lenses;
    const query = {
      select: () => query, eq: () => query, in: () => query,
      maybeSingle: async () => ({ error: null, data: rows[0] ?? null }),
      then: (done: (value: { error: null; data: unknown[] }) => unknown) => Promise.resolve({ error: null, data: rows }).then(done),
    };
    return query;
  } }),
}));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  from: () => ({ select: () => ({ eq: (_column: string, key: string) => ({ maybeSingle: () => mocks.config(key) }) }) }),
  rpc: mocks.rpc,
} }));

import { route_follow } from "@/lib/follow-along.functions";

type Reply = { intent: string; other?: number; relate?: { note: string | null; sentences: string[]; shared: string[]; from: unknown[]; other: { title: string } } };
const route = route_follow as unknown as (input: { data: unknown }) => Promise<Reply>;
const line = { text: "how does this connect to healing forward", topic_number: 9, intents: ["sources", "deeper", "try"] };
const note = "Both pictures rest on psychology about effort, and Festinger appears behind each.";

beforeEach(() => {
  vi.clearAllMocks();
  process.env["ANTHROPIC_API_KEY"] = "test-key";
  mocks.pages = [
    { topic_number: 9, slug: "topic-09", title: "Topic nine", sentence: "Nine sentence." },
    { topic_number: 6, slug: "topic-06", title: "Topic six", sentence: "Six sentence." },
  ];
  mocks.lenses = [
    { topic_number: 9, lens: "mind", line: "Nine line about effort (Festinger).", sure_label: "Supported", ref_keys: ["Festinger 1957"] },
    { topic_number: 6, lens: "mind", line: "Six line about effort.", sure_label: "Established", ref_keys: ["Festinger 1957"] },
  ];
  mocks.config.mockImplementation(async (key: string) => ({ error: null, data: { value: key === "match_topic_daily_cap" ? 5 : "test-model" } }));
  let calls = 0;
  mocks.rpc.mockImplementation(async () => ({ data: (calls += 1) }));
  mocks.ask.mockResolvedValueOnce('{"intent":"relate","other":6}').mockResolvedValue(note);
});

describe("route_follow with a relate line", () => {
  it("lists the titles, then writes one checked note from stored lines only, counted against the same cap", async () => {
    const reply = await route({ data: line });
    expect(reply.intent).toBe("relate");
    expect(reply.other).toBe(6);
    expect(reply.relate?.note).toBe(note);
    expect(reply.relate?.other.title).toBe("Topic six");
    expect(reply.relate?.from).toHaveLength(2);
    expect(mocks.rpc).toHaveBeenCalledTimes(2);
    const [, model, instruction, request] = mocks.ask.mock.calls[0] ?? [];
    expect(instruction).toContain("relate");
    expect(request).toContain("Available: sources, deeper, try, relate");
    expect(request).toContain("6. Topic six");
    expect(request).toContain("9. Topic nine");
    const [, noteModel, , noteRequest, options] = mocks.ask.mock.calls[1] ?? [];
    expect(noteModel).toBe(model);
    expect(noteRequest).toContain("First picture: Nine sentence.");
    expect(noteRequest).toContain("Six line about effort.");
    expect(noteRequest).toContain("Shared names: Festinger");
    expect(noteRequest).not.toContain(line.text);
    expect(noteRequest).not.toContain("1957");
    expect(options).toMatchObject({ noThinking: true });
  });

  it.each(['{"intent":"relate","other":9}', '{"intent":"relate","other":21}', '{"intent":"relate","other":"6"}', '{"intent":"relate","other":7}'])("turns %s into a different question", async (reply) => {
    mocks.ask.mockReset();
    mocks.ask.mockResolvedValue(reply);
    expect(await route({ data: line })).toEqual({ intent: "new" });
    expect(mocks.ask).toHaveBeenCalledTimes(1);
  });

  it("shows both stored sentences when the cap is reached before the note", async () => {
    mocks.rpc.mockReset();
    mocks.rpc.mockResolvedValueOnce({ data: 5 }).mockResolvedValue({ data: 6 });
    const reply = await route({ data: line });
    expect(reply.relate).toMatchObject({ note: null, sentences: ["Nine sentence.", "Six sentence."], shared: ["Festinger 1957"], from: [] });
    expect(mocks.ask).toHaveBeenCalledTimes(1);
  });

  it("shows both stored sentences when the note fails the check", async () => {
    mocks.ask.mockReset();
    mocks.ask.mockResolvedValueOnce('{"intent":"relate","other":6}').mockResolvedValue("We think you should read both.");
    expect((await route({ data: line })).relate).toMatchObject({ note: null, sentences: ["Nine sentence.", "Six sentence."] });
  });

  it("does not offer relate away from a topic page", async () => {
    mocks.ask.mockReset();
    mocks.ask.mockResolvedValue('{"intent":"relate","other":6}');
    expect(await route({ data: { ...line, topic_number: null, intents: [] } })).toEqual({ intent: "new" });
    expect(mocks.ask.mock.calls[0]?.[3]).not.toContain("relate");
  });
});
