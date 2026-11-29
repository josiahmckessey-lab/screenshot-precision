import { describe, expect, it } from "vitest";

import { checkFollowReply, followLabel, followQuote, parseFollowReply, ruleIntent, sanitizeFollowInput } from "@/lib/follow-along";

const all = ["sources", "deeper", "try"] as const;

describe("Follow along word rules", () => {
  it.each([
    ["where are the sources", { intent: "sources" }],
    ["How do we know?", { intent: "sources" }],
    ["show me the research", { intent: "sources" }],
    ["evidence please", { intent: "sources" }],
    ["explain more", { intent: "deeper" }],
    ["why", { intent: "deeper" }],
    ["go deeper", { intent: "deeper" }],
    ["something small to try", { intent: "try" }],
    ["what can I do", { intent: "try" }],
    ["more to try", { intent: "try" }],
    ["the brain science", { intent: "sources", lens: "brain" }],
    ["psychology", { intent: "sources", lens: "mind" }],
    ["faith", { intent: "sources", lens: "faith" }],
    ["research on the brain", { intent: "sources", lens: "brain" }],
  ])("maps %s on the device", (line, expected) => {
    expect(ruleIntent(line)).toEqual(expected);
  });

  it.each(["why do I keep pushing people away", "my brother will not talk to me", "hello there friend", "", "the"])(
    "leaves %s to the next step", (line) => {
      expect(ruleIntent(line)).toBeNull();
    });
});

describe("Follow along reply checks", () => {
  it("accepts only the fixed intents and field keys", () => {
    expect(parseFollowReply('{"intent":"sources","lens":"brain"}', all)).toEqual({ intent: "sources", lens: "brain" });
    expect(parseFollowReply('Sure: {"intent":"guide"}', all)).toEqual({ intent: "guide" });
    expect(parseFollowReply('{"intent":"none"}', [])).toEqual({ intent: "none" });
    expect(parseFollowReply('{"intent":"deeper","lens":"brain"}', all)).toEqual({ intent: "deeper" });
  });

  it.each([
    "", "not json", "[1,2]", '{"intent":"advice"}', '{"intent":"sources","lens":"stars"}', '{"intent":"try","text":"Do this."}',
    '{"intent":"none","capped":true}', '{"intent":5}', '{"lens":"mind"}',
  ])("falls back to a different question for %s", (reply) => {
    expect(parseFollowReply(reply, all)).toEqual({ intent: "new" });
  });

  it("falls back when the page does not offer the action", () => {
    expect(parseFollowReply('{"intent":"deeper"}', [])).toEqual({ intent: "new" });
    expect(checkFollowReply({ intent: "try" }, ["sources"])).toEqual({ intent: "new" });
    expect(checkFollowReply({ intent: "none", capped: true }, [])).toEqual({ intent: "none", capped: true });
  });

  it("cuts the line to 400 characters and keeps only known context", () => {
    expect(sanitizeFollowInput({ text: "  " })).toBeNull();
    expect(sanitizeFollowInput(null)).toBeNull();
    const input = sanitizeFollowInput({ text: "x".repeat(900), topic_number: 9, intents: ["try", "shout", "sources"], extra: "kept out" });
    expect(input).toEqual({ text: "x".repeat(400), topic_number: 9, intents: ["sources", "try"] });
    expect(sanitizeFollowInput({ text: "a", topic_number: 99, intents: "try" })).toEqual({ text: "a", topic_number: null, intents: [] });
  });

  it("names what was understood and cuts the quoted words at 200 characters", () => {
    expect(followLabel("sources")).toBe("Sources");
    expect(followLabel("deeper")).toBe("Go deeper");
    expect(followLabel("try")).toBe("Something to try");
    expect(followLabel("sources", "brain")).toBe("Brain science");
    expect(followLabel("new")).toBe("A different question");
    expect(followQuote("short")).toBe("short");
    expect(followQuote("y".repeat(250))).toBe(`${"y".repeat(200)}...`);
  });
});
