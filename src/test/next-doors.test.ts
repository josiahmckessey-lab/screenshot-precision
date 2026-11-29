import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ ask: vi.fn(), pagesIn: vi.fn(), config: vi.fn(), rpc: vi.fn() }));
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
  createPublicReadClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ in: mocks.pagesIn }) }) }) }),
}));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  from: () => ({ select: () => ({ eq: (_column: string, key: string) => ({ maybeSingle: () => mocks.config(key) }) }) }),
  rpc: mocks.rpc,
} }));

import { pick_next_doors } from "@/lib/next-doors.functions";
import { parseDoorsReply, sanitizeDoorsInput } from "@/lib/next-doors";

const pick = pick_next_doors as unknown as (input: { data: unknown }) => Promise<{ picked: number[]; ai: boolean }>;
const good = { topic_number: 9, candidates: [10, 6, 8, 1], trail: ["adds", "why"] };

beforeEach(() => {
  vi.clearAllMocks();
  process.env["ANTHROPIC_API_KEY"] = "test-key";
  mocks.pagesIn.mockResolvedValue({ error: null, data: [1, 6, 8, 10].map((n) => ({ topic_number: n, title: `Title ${n}`, home_line: `Line ${n}` })) });
  mocks.config.mockImplementation(async (key: string) => ({ error: null, data: { value: key === "match_topic_daily_cap" ? 5 : "test-model" } }));
  mocks.rpc.mockResolvedValue({ data: 1 });
  mocks.ask.mockResolvedValue("[8, 10]");
});

describe("Next pages input", () => {
  it.each([
    null, "text", [], {}, { ...good, topic_number: 0 }, { ...good, topic_number: 21 }, { ...good, topic_number: "9" },
    { ...good, candidates: [] }, { ...good, candidates: [10, 99] }, { ...good, candidates: [10, 10] }, { ...good, candidates: [1.5] },
    { ...good, candidates: "10" }, { ...good, candidates: [10, "6"] },
  ])("rejects %j without calling anything", async (input) => {
    expect(sanitizeDoorsInput(input)).toBeNull();
    expect(await pick({ data: input })).toEqual({ picked: [], ai: false });
    expect(mocks.rpc).not.toHaveBeenCalled();
    expect(mocks.ask).not.toHaveBeenCalled();
  });
  it("keeps only known tokens and drops every other field", () => {
    expect(sanitizeDoorsInput({ ...good, trail: ["adds", "a typed sentence", 7, "faith"], text: "typed words" }))
      .toEqual({ topic_number: 9, candidates: [10, 6, 8, 1], trail: ["adds", "faith"] });
    expect(sanitizeDoorsInput({ topic_number: 9, candidates: [10] })).toEqual({ topic_number: 9, candidates: [10], trail: [] });
  });
});

describe("Next pages reply", () => {
  it.each([["[8,10]", [8, 10]], ["Here: [1]", [1]], ["[6, 8, 10]", [6, 8, 10]]])("accepts %s", (reply, picked) => {
    expect(parseDoorsReply(reply, [10, 6, 8, 1])).toEqual(picked);
  });
  it.each(["", "none", "[]", "[3]", "[8,8]", "[10,6,8,1]", "[\"8\"]", "[8, 2.5]", "{\"picked\":8}", "[8"])("refuses %s", (reply) => {
    expect(parseDoorsReply(reply, [10, 6, 8, 1])).toBeNull();
  });
});

describe("pick_next_doors", () => {
  it("sends only tapped tokens and stored titles and lines, then returns the validated order", async () => {
    expect(await pick({ data: { ...good, text: "typed words" } })).toEqual({ picked: [8, 10], ai: true });
    expect(mocks.rpc).toHaveBeenCalledWith("record_match_call");
    const [key, model, , request, options] = mocks.ask.mock.calls[0]!;
    expect([key, model]).toEqual(["test-key", "test-model"]);
    expect(request).toBe("Taps: adds, why\n\nCandidates:\n10: Title 10. Line 10\n6: Title 6. Line 6\n8: Title 8. Line 8\n1: Title 1. Line 1");
    expect(request).not.toContain("typed words");
    expect(options.timeoutMs).toBeLessThan(4000);
  });
  it.each(["[3]", "not a list", "[8, 8]"])("falls back to stored order on the reply %s", async (reply) => {
    mocks.ask.mockResolvedValue(reply);
    expect(await pick({ data: good })).toEqual({ picked: [10, 6, 8], ai: false });
  });
  it("falls back when the call fails", async () => {
    mocks.ask.mockRejectedValue(new Error("provider_status_500"));
    expect(await pick({ data: good })).toEqual({ picked: [10, 6, 8], ai: false });
  });
  it("counts against the daily cap and skips the call once it is reached", async () => {
    mocks.rpc.mockResolvedValue({ data: 6 });
    expect(await pick({ data: good })).toEqual({ picked: [10, 6, 8], ai: false });
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(mocks.ask).not.toHaveBeenCalled();
    mocks.rpc.mockResolvedValue({ data: 5 });
    expect(await pick({ data: good })).toEqual({ picked: [8, 10], ai: true });
  });
  it("skips the call when the count cannot be read", async () => {
    mocks.rpc.mockResolvedValue({ data: null });
    expect(await pick({ data: good })).toEqual({ picked: [10, 6, 8], ai: false });
    expect(mocks.ask).not.toHaveBeenCalled();
  });
});
