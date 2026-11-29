import { describe, expect, it, vi } from "vitest";

import type { LensLine } from "@/lib/acknowledge";
import { PRIVACY_SECTIONS } from "@/content/privacy";
import { RELATE_PRIVACY } from "@/lib/brand";
import { checkFollowReply, parseFollowReply } from "@/lib/follow-along";
import { buildRelate, readLensRefs, refName, sanitizeRelate, sharedRefs, validOther, type RelatePage, type RelateRequest } from "@/lib/relate";

const intents = ["sources", "deeper", "try"] as const;
const current: RelatePage = { topic_number: 9, slug: "topic-09", title: "Topic nine", sentence: "Letting go can feel like admitting it was for nothing." };
const other: RelatePage = { topic_number: 6, slug: "topic-06", title: "Topic six", sentence: "Old strengths can be carried into what comes next." };
const lines: LensLine[] = [
  { topic_number: 9, lens: "mind", line: "Meaning research follows how people rebuild a story after loss (Park).", sure_label: "Supported" },
  { topic_number: 9, lens: "together", line: "Groups hold on to shared effort.", sure_label: "Contested" },
  { topic_number: 6, lens: "mind", line: "Dissonance studies show effort makes a choice feel worth more (Festinger).", sure_label: "Established" },
  { topic_number: 3, lens: "mind", line: "A line from an unrelated topic.", sure_label: "Established" },
];
const refs = { 9: ["Park 2010", "Festinger 1957"], 6: ["Festinger 1957", "Other 2001"] };
const input = { crisis: false, current, other, lines, refs };
const good = "Both pictures rest on psychology about effort and meaning, and Festinger appears behind each.";

describe("relate intent", () => {
  it("is accepted only with a whole number from 1 to 20 that differs from the current topic", () => {
    expect(parseFollowReply('{"intent":"relate","other":6}', intents, 9)).toEqual({ intent: "relate", other: 6 });
    expect(validOther(6, 9)).toBe(true);
    for (const bad of [9, 0, 21, 6.5, "6", null, undefined, -1]) {
      expect(checkFollowReply({ intent: "relate", other: bad }, intents, 9)).toEqual({ intent: "new" });
    }
    expect(parseFollowReply('{"intent":"relate"}', intents, 9)).toEqual({ intent: "new" });
  });

  it("is never accepted away from a topic page", () => {
    expect(parseFollowReply('{"intent":"relate","other":6}', intents, null)).toEqual({ intent: "new" });
    expect(parseFollowReply('{"intent":"relate","other":6}', intents)).toEqual({ intent: "new" });
  });

  it("never takes a card from a model reply, and checks the card that reaches the device", async () => {
    const card = await buildRelate(input, null);
    expect(parseFollowReply(JSON.stringify({ intent: "relate", other: 6, relate: card }), intents, 9)).toEqual({ intent: "new" });
    expect(checkFollowReply({ intent: "relate", other: 6, relate: card }, intents, 9)).toEqual({ intent: "relate", other: 6, relate: card });
    expect(checkFollowReply({ intent: "relate", other: 7, relate: card }, intents, 9)).toEqual({ intent: "new" });
    expect(checkFollowReply({ intent: "relate", other: 6, relate: { ...card, sentences: ["only one"] } }, intents, 9)).toEqual({ intent: "new" });
    expect(checkFollowReply({ intent: "sources", relate: card }, intents, 9)).toEqual({ intent: "new" });
    expect(sanitizeRelate({ ...card, note: "A note with nothing to show for it." }, 9)).toBeNull();
  });
});

describe("relate note", () => {
  it("is built from both topics' lines and sentences, and lists what it drew from", async () => {
    const write = vi.fn(async (_request: RelateRequest) => good);
    const card = await buildRelate(input, write);
    const request = write.mock.calls[0]?.[0];
    expect(request?.first.map((line) => line.line)).toEqual([lines[0]!.line, lines[1]!.line]);
    expect(request?.second.map((line) => line.line)).toEqual([lines[2]!.line]);
    expect(request?.sentences).toEqual([current.sentence, other.sentence]);
    expect(request?.apart).toBe(false);
    expect(card.note).toBe(good);
    expect(card.other).toEqual({ topic_number: 6, slug: "topic-06", title: "Topic six" });
    expect(card.from).toEqual(lines.slice(0, 3).map(({ topic_number, line, sure_label }) => ({ topic_number, line, sure_label })));
  });

  it("offers shared names only when the two topics share them", async () => {
    expect(sharedRefs(refs[9], refs[6])).toEqual(["Festinger 1957"]);
    expect(refName("Kahneman and Tversky 1979")).toBe("Kahneman and Tversky");
    expect(readLensRefs([{ topic_number: 9, ref_keys: ["A 2001", "A 2001", 4] }, { topic_number: 9, ref_keys: ["B 2002"] }, { topic_number: 99, ref_keys: ["C"] }])).toEqual({ 9: ["A 2001", "B 2002"] });
    const write = vi.fn(async (_request: RelateRequest) => good);
    expect((await buildRelate(input, write)).shared).toEqual(["Festinger 1957"]);
    expect(write.mock.calls[0]?.[0].names).toEqual(["Festinger"]);
    const apart = await buildRelate({ ...input, refs: { 9: ["Park 2010"], 6: ["Other 2001"] } }, write);
    expect(write.mock.calls[1]?.[0].names).toEqual([]);
    expect(apart.shared).toEqual([]);
    // A name that is in neither the lines nor the shared names fails the check.
    expect(apart.note).toBe(good);
    expect((await buildRelate(input, async () => "Both pictures follow Bandura on effort.")).note).toBeNull();
  });

  it("asks for a plain different research note when no name and no field is shared", async () => {
    const write = vi.fn(async (_request: RelateRequest) => "The two pictures rest on different research.");
    const apartLines = lines.map((line) => (line.topic_number === 6 ? { ...line, lens: "brain" as const } : line));
    await buildRelate({ ...input, lines: apartLines, refs: {} }, write);
    expect(write.mock.calls[0]?.[0].apart).toBe(true);
  });

  it.each([
    ["too long", Array.from({ length: 46 }, () => "word").join(" ") + "."],
    ["three sentences", "One thing. Two things. Three things."],
    ["first person", "We see both pictures rest on psychology."],
    ["a hyphen", "Both pictures rest on well-known psychology."],
    ["advice", "Both pictures say a person should hold on."],
  ])("falls back to both stored sentences when the note is %s", async (_why, reply) => {
    const card = await buildRelate(input, async () => reply);
    expect(card).toEqual({ other: { topic_number: 6, slug: "topic-06", title: "Topic six" }, note: null, sentences: [current.sentence, other.sentence], shared: ["Festinger 1957"], from: [] });
  });

  it("falls back when the call fails, the cap is reached or no call is allowed", async () => {
    const capped = await buildRelate(input, async () => { throw new Error("capped"); });
    expect(capped.note).toBeNull();
    expect(capped.sentences).toEqual([current.sentence, other.sentence]);
    expect((await buildRelate(input, null)).note).toBeNull();
  });

  it("skips the AI for a crisis line", async () => {
    const write = vi.fn(async (_request: RelateRequest) => good);
    const card = await buildRelate({ ...input, crisis: true }, write);
    expect(write).not.toHaveBeenCalled();
    expect(card.note).toBeNull();
    expect(card.sentences).toEqual([current.sentence, other.sentence]);
  });
});

describe("relate privacy", () => {
  it("is stated in short and where typed text goes", () => {
    expect(RELATE_PRIVACY).toBe("When a typed line asks how two ideas connect, the line is sent to the same AI to find the other idea and to write one short note from this library's own sources. It is not saved.");
    for (const lead of ["In short.", "Where typed text goes."]) expect(PRIVACY_SECTIONS.find((section) => section.lead === lead)?.body).toContain(RELATE_PRIVACY);
  });
});
