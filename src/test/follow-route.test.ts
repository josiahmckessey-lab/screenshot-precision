import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ ask: vi.fn(), page: vi.fn(), config: vi.fn(), rpc: vi.fn() }));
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
  createPublicReadClient: () => ({ from: () => ({ select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: mocks.page }) }) }) }) }),
}));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  from: () => ({ select: () => ({ eq: (_column: string, key: string) => ({ maybeSingle: () => mocks.config(key) }) }) }),
  rpc: mocks.rpc,
} }));

import { route_follow } from "@/lib/follow-along.functions";

const route = route_follow as unknown as (input: { data: unknown }) => Promise<{ intent: string; lens?: string; capped?: boolean }>;
const line = { text: "my brother will not talk to me", topic_number: 9, intents: ["sources", "deeper", "try"] };

beforeEach(() => {
  vi.clearAllMocks();
  process.env["ANTHROPIC_API_KEY"] = "test-key";
  mocks.page.mockResolvedValue({ error: null, data: { title: "Topic nine", sentence: "Nine sentence" } });
  mocks.config.mockImplementation(async (key: string) => ({ error: null, data: { value: key === "match_topic_daily_cap" ? 5 : "test-model" } }));
  mocks.rpc.mockResolvedValue({ data: 1 });
  mocks.ask.mockResolvedValue('{"intent":"sources","lens":"mind"}');
});

describe("route_follow", () => {
  it("sends the line cut to 400 characters with the page context, to the sorter's model, counted once", async () => {
    expect(await route({ data: { ...line, text: "q".repeat(600) } })).toEqual({ intent: "sources", lens: "mind" });
    expect(mocks.rpc).toHaveBeenCalledTimes(1);
    expect(mocks.rpc).toHaveBeenCalledWith("record_match_call");
    const [key, model, , request, options] = mocks.ask.mock.calls[0] ?? [];
    expect([key, model]).toEqual(["test-key", "test-model"]);
    expect(request).toContain(`Typed line:\n${"q".repeat(400)}`);
    expect(request).not.toContain("q".repeat(401));
    expect(request).toContain("Available: sources, deeper, try");
    expect(options).toMatchObject({ noThinking: true });
  });

  it("skips the call at the daily cap", async () => {
    mocks.rpc.mockResolvedValue({ data: 6 });
    expect(await route({ data: line })).toEqual({ intent: "none", capped: true });
    expect(mocks.ask).not.toHaveBeenCalled();
  });

  it.each(["I think you should rest.", '{"intent":"advice"}', '{"intent":"deeper","note":"Rest more."}', ""])("falls back to a different question for the reply %s", async (reply) => {
    mocks.ask.mockResolvedValue(reply);
    expect(await route({ data: line })).toEqual({ intent: "new" });
  });

  it("falls back when the call fails, and never throws or logs the line", async () => {
    const log = vi.spyOn(console, "log"); const error = vi.spyOn(console, "error"); const warn = vi.spyOn(console, "warn");
    mocks.ask.mockRejectedValue(new Error("provider_status_500"));
    expect(await route({ data: line })).toEqual({ intent: "new" });
    for (const spy of [log, error, warn]) expect(spy).not.toHaveBeenCalled();
  });

  it("does nothing for an empty line", async () => {
    expect(await route({ data: { text: "   " } })).toEqual({ intent: "none" });
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
