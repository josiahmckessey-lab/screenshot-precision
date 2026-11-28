import { describe, expect, it, vi } from "vitest";
import { buildNote, checkNote, sanitizeLenses, sanitizeNote, type LensLine } from "@/lib/acknowledge";
import { LENS_LABELS, thinNote } from "@/lib/brand";
import { IDEAS_SESSION_KEY, readIdeas, saveIdeas } from "@/lib/ideas-session";
import { parseMatchReply } from "@/lib/match-topics";
import { lensesFromText } from "@/lib/question-match";

const lines: LensLine[] = [
  { topic_number: 4, lens: "brain", line: "Stress weakens the brain's planning areas and strengthens older alarm circuits (Arnsten, LeDoux).", sure_label: "Established" },
  { topic_number: 1, lens: "brain", line: "Brain research shows stress turns down the planning areas (Arnsten, Squire).", sure_label: "Supported" },
];
const texts = lines.map((line) => line.line);
const clean = "This question comes from brain science. This library's model uses work by Arnsten and LeDoux on how stress weakens planning and strengthens alarm circuits.";
const fortySix = `${Array.from({ length: 45 }, () => "stress").join(" ")} weakens.`;

describe("Short note checks", () => {
  it("accepts a clean note", () => {
    expect(checkNote(clean, texts)).toBeNull();
    expect(checkNote("This library's model reads the field through God and grace.", ["grace"])).toBeNull();
  });

  it.each([
    ["46 words", fortySix, "words"],
    ["3 sentences", "This comes from brain science. Stress weakens planning. Alarm circuits grow stronger.", "sentences"],
    ["I", "This comes from brain science, and I think stress weakens planning.", "first_person"],
    ["we", "This comes from brain science, and we see stress weaken planning.", "first_person"],
    ["a hyphen", "This comes from brain science and stress weakens long-term planning.", "dash"],
    ["a dash", "This comes from brain science \u2014 stress weakens planning.", "dash"],
    ["a digit", "This comes from brain science and 2 studies on stress.", "digit"],
    ["should", "This comes from brain science, so a person should rest.", "blocked"],
    ["an invented name", "This comes from brain science, drawing on Arnsten and Sapolsky.", "name"],
    ["a lowercase therapy", "This comes from brain science, which shapes therapy.", "blocked"],
    ["the model", "This comes from brain science, and the model leans on it.", "blocked"],
    ["nothing", "   ", "empty"],
  ])("rejects %s", (_name, note, reason) => {
    expect(checkNote(note, texts)).toBe(reason);
  });

  it("counts exactly 45 words as allowed", () => {
    expect(checkNote(`${Array.from({ length: 44 }, () => "stress").join(" ")} weakens.`, texts)).toBeNull();
  });
});

describe("Short note composing", () => {
  const input = { crisis: false, matches: [4, 1], lenses: ["brain" as const] };
  const loadLines = async () => lines;

  it("keeps a clean reply as an AI note with every line it drew from", async () => {
    const note = await buildNote(input, { loadLines, write: async () => clean });
    expect(note).toEqual({ text: clean, ai: true, lens: "brain", from: lines.map(({ topic_number, line, sure_label }) => ({ topic_number, line, sure_label })) });
  });

  it("uses the first stored line, word for word, when the reply fails a check", async () => {
    const fallback = { text: texts[0], ai: false, lens: "brain", from: [{ topic_number: 4, line: texts[0], sure_label: "Established" }] };
    expect(await buildNote(input, { loadLines, write: async () => "You should rest more." })).toEqual(fallback);
    expect(await buildNote(input, { loadLines, write: async () => { throw new Error("capped"); } })).toEqual(fallback);
    expect(await buildNote(input, { loadLines, write: null })).toEqual(fallback);
  });

  it("orders lines by the matched topics", async () => {
    const note = await buildNote({ ...input, matches: [1, 4] }, { loadLines, write: null });
    expect(note?.text).toBe(texts[1]);
  });

  it("skips everything when crisis is true or nothing matched", async () => {
    const load = vi.fn(loadLines);
    const write = vi.fn(async () => clean);
    expect(await buildNote({ ...input, crisis: true }, { loadLines: load, write })).toBeNull();
    expect(await buildNote({ ...input, matches: [] }, { loadLines: load, write })).toBeNull();
    expect(await buildNote({ ...input, lenses: [] }, { loadLines: load, write })).toBeNull();
    expect(load).not.toHaveBeenCalled();
    expect(write).not.toHaveBeenCalled();
  });

  it("gives the thin note with no model call when no line exists for the field", async () => {
    const write = vi.fn(async () => clean);
    const note = await buildNote({ ...input, lenses: ["faith", "thought"] }, { loadLines, write });
    expect(note).toEqual({ text: thinNote(LENS_LABELS.faith), ai: false, lens: "faith", from: [] });
    expect(note?.text).toBe("Scripture and theology: this picture rests mostly on other fields. The sources on each topic page show what it draws on.");
    expect(write).not.toHaveBeenCalled();
  });

  it("moves to the second field when only it has lines", async () => {
    const note = await buildNote({ ...input, lenses: ["faith", "brain"] }, { loadLines, write: null });
    expect(note?.lens).toBe("brain");
  });
});

describe("Fields", () => {
  it("validates sorter fields against the six keys and defaults to none", () => {
    expect(sanitizeLenses(["brain", "soul", "faith", "mind"])).toEqual(["brain", "faith"]);
    expect(sanitizeLenses(["mind", "mind"])).toEqual(["mind"]);
    expect(sanitizeLenses("brain")).toEqual([]);
    expect(parseMatchReply('{"matches":[4],"fit":"close","crisis":false,"lenses":["brain","nope"]}')?.lenses).toEqual(["brain"]);
    expect(parseMatchReply('{"matches":[4],"crisis":false}')?.lenses).toEqual([]);
  });

  it("finds fields from common words when the sorter names none", () => {
    expect(lensesFromText("What does dopamine do in the nervous system?")).toEqual(["brain"]);
    expect(lensesFromText("Does God hear prayer, and what does the Bible say about grace?")).toEqual(["faith"]);
    expect(lensesFromText("Is there meaning in philosophy for a family?")).toEqual(["thought", "together"]);
    expect(lensesFromText("a quiet Tuesday afternoon since single")).toEqual([]);
  });
});

describe("Stored notes", () => {
  const note = { text: clean, ai: true, lens: "brain" as const, from: [{ topic_number: 4, line: texts[0] ?? "", sure_label: "Established" }] };

  it("keeps a valid note with the other results", () => {
    const result = { text: "stress", matches: [4], sayings: {}, fit: "close" as const, crisis: false, note };
    saveIdeas(sessionStorage, result);
    expect(readIdeas(sessionStorage)).toEqual(result);
  });

  it("reads an older stored result without a note", () => {
    sessionStorage.setItem(IDEAS_SESSION_KEY, JSON.stringify({ text: "older", matches: [4], crisis: false }));
    expect(readIdeas(sessionStorage)).toEqual({ text: "older", matches: [4], crisis: false });
  });

  it("drops a note that is malformed, unknown, or beside crisis help", () => {
    expect(sanitizeNote({ ...note, lens: "soul" })).toBeNull();
    expect(sanitizeNote({ ...note, text: 7 })).toBeNull();
    expect(sanitizeNote({ ...note, from: [] })).toBeNull();
    expect(sanitizeNote({ ...note, from: [{ topic_number: 4, line: "x", sure_label: "Certain" }] })).toBeNull();
    expect(sanitizeNote({ ...note, ai: false, from: [] })).toEqual({ ...note, ai: false, from: [] });
    sessionStorage.setItem(IDEAS_SESSION_KEY, JSON.stringify({ text: "x", matches: [4], crisis: true, note }));
    expect(readIdeas(sessionStorage)?.note).toBeNull();
  });
});
