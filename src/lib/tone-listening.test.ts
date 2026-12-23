import { describe, expect, it } from "vitest";
import { normalizePillars, overallScore } from "./coach-scoring";
import { appendToneFeedback, applyListenedTone, listenBytes, listenWindowMs, normalizeTone, type ListenedTone } from "./tone-listening";
import { formatCallFeedback, splitCallFeedback } from "./call-feedback";

const pillars = (over: Record<string, unknown> = {}) => normalizePillars({
  intro: { status: "performed", score: 8, went_well: "Clear opener.", to_fix: "" },
  needs_analysis: { status: "performed", score: 7, went_well: "", to_fix: "Ask about expenses." },
  tonality: { status: "performed", score: 8 },
  medical: { status: "performed", score: 9 },
  social: { status: "not_attempted" }, bank: { status: "not_attempted" }, close: { status: "not_attempted" },
  rapport: { status: "performed", score: 7 }, script: { status: "performed", score: 7 },
  ...over,
});
const section = (score: number, heard = true) => ({ heard, score, went_well: "You stayed calm.", to_fix: "Drop your voice at the end." });

describe("listening window", () => {
  it("stops listening once Needs Analysis is done", () => {
    const sections = [{ pillar: "intro", start_ms: 0 }, { pillar: "needs_analysis", start_ms: 110_000 }, { pillar: "medical", start_ms: 275_000 }, { pillar: "social", start_ms: 555_000 }];
    expect(listenWindowMs(sections, 614_000)).toBe(285_000);
  });
  it("covers the whole recording when the call ended before the health questions", () => {
    expect(listenWindowMs([{ pillar: "intro", start_ms: 0 }, { pillar: "needs_analysis", start_ms: 60_000 }], 180_000)).toBe(180_000);
  });
  it("sends only the opening share of a streamable recording and never more than the cap", () => {
    expect(listenBytes({ mime: "audio/webm", totalBytes: 16_000_000, windowMs: 285_000, durationMs: 614_000 })).toBe(Math.ceil(16_000_000 * 285_000 / 614_000));
    expect(listenBytes({ mime: "audio/webm", totalBytes: 46_000_000, windowMs: 900_000, durationMs: 1_000_000, maxBytes: 10_000_000 })).toBe(10_000_000);
  });
  it("skips recordings that cannot be cut and are too large, or are not audio it can hear", () => {
    expect(listenBytes({ mime: "audio/mp4", totalBytes: 48_000_000, windowMs: 100_000, durationMs: 900_000 })).toBeNull();
    expect(listenBytes({ mime: "audio/mp4", totalBytes: 4_000_000, windowMs: 100_000, durationMs: 900_000 })).toBe(4_000_000);
    expect(listenBytes({ mime: "text/html", totalBytes: 4_000_000, windowMs: 1, durationMs: 1 })).toBeNull();
  });
});

describe("listened tone", () => {
  it("adds quoted praise and concrete voice advice to the main explanation, including a closed call", () => {
    const summary = formatCallFeedback("You closed the call.", [{ point: "You confirmed the plan.", agent_quote: "", client_quote: "", next_time: "" }], [], "");
    const tone: ListenedTone = { intro: section(4), needs_analysis: section(8), moments: [
      { time_ms: 0, section: "intro", expected: "authoritative", heard: "unsure", line: "This is Alex.", note: "Your voice rose at the end. Finish with a steady downward ending, then pause." },
      { time_ms: 60000, section: "needs_analysis", expected: "concerned", heard: "concerned", line: "Who would handle that?", note: "You slowed down and sounded concerned. Keep that gentle pace here." },
    ] };
    const before = pillars();
    const feedback = splitCallFeedback(appendToneFeedback(summary, tone, before));
    expect(feedback?.right).toHaveLength(2);
    expect(feedback?.right.join(" ")).toContain("Keep that gentle pace");
    expect(feedback?.wrong).toEqual(['Your tone (Intro): Your voice rose at the end. Finish with a steady downward ending, then pause. You said: “This is Alex.”.']);
    expect(before.intro.score).toBe(8);
    expect(before.needs_analysis.score).toBe(7);
  });
  it("does not add invented quotes, unheard sections or faults to a strong call", () => {
    const summary = formatCallFeedback("Good call.", [], [], "");
    const tone = normalizeTone({ intro: section(9), needs_analysis: section(8, false), moments: [
      { time_ms: 0, section: "intro", expected: "authoritative", heard: "authoritative", line: "This is Alex.", note: "You sounded steady. Keep that pace." },
      { time_ms: 1, section: "intro", expected: "concerned", heard: "flat", line: "Invented quote.", note: "Slow down." },
      { time_ms: 2, section: "needs_analysis", expected: "concerned", heard: "flat", line: "This is Alex.", note: "Slow down." },
    ] }, "This is Alex.");
    expect(tone).not.toBeNull();
    const feedback = splitCallFeedback(appendToneFeedback(summary, tone!, pillars()));
    expect(feedback?.right).toEqual(['Your tone (Intro): You sounded steady. Keep that pace. You said: “This is Alex.”.']);
    expect(feedback?.wrong.join(" ")).toContain("No clear mistake");
    expect(feedback?.wrong.join(" ")).not.toContain("Slow down");
  });
  it("scores Tonality from what was heard in the Intro and Needs Analysis and leaves their own scores alone", () => {
    const before = pillars();
    const after = applyListenedTone(before, { intro: section(4), needs_analysis: section(5), moments: [] });
    expect(after.tonality.score).toBe(5);
    expect(after.tonality.evidence).toContain("Intro and Needs Analysis");
    expect(after.intro.score).toBe(8);
    expect(after.needs_analysis.score).toBe(7);
    expect(after.intro.to_fix).toContain("Your voice: Drop your voice at the end.");
    expect(after.medical).toEqual(before.medical);
    expect(overallScore(after)).toBeLessThan(overallScore(before));
  });
  it("uses only the Intro when Needs Analysis never happened", () => {
    const after = applyListenedTone(pillars({ needs_analysis: { status: "not_attempted" } }), { intro: section(9), needs_analysis: section(2), moments: [] });
    expect(after.tonality.score).toBe(9);
    expect(after.needs_analysis.score).toBeNull();
    expect(after.needs_analysis.to_fix).toBe("");
  });
  it("keeps the existing Tonality when nothing could be heard", () => {
    const before = pillars();
    expect(applyListenedTone(before, null)).toBe(before);
    expect(applyListenedTone(before, { intro: section(3, false), needs_analysis: section(3, false), moments: [] })).toBe(before);
  });
  it("rejects an unusable answer and drops quoted lines that are not in the transcript", () => {
    const transcript = "[00:03] Speaker A: Hey Brenda, this is Alex. Is it still left open?";
    expect(normalizeTone({ intro: { heard: false }, needs_analysis: { heard: false } }, transcript)).toBeNull();
    const tone = normalizeTone({
      intro: { heard: true, score: 12, went_well: "Steady.", to_fix: "" }, needs_analysis: { heard: false },
      moments: [
        { time_ms: 3000, section: "intro", expected: "authoritative", heard: "unsure", line: "is it still left open?", note: "Your voice went up." },
        { time_ms: 9000, section: "intro", expected: "playful", heard: "playful", line: "I never said this", note: "You laughed." },
        { time_ms: 9000, section: "close", expected: "playful", heard: "playful", line: "", note: "Outside the window." },
        { time_ms: 9000, section: "intro", expected: "angry", heard: "flat", line: "", note: "Not a tag." },
      ],
    }, transcript);
    expect(tone?.intro.score).toBe(10);
    expect(tone?.moments.map((m) => m.line)).toEqual(["is it still left open?", ""]);
  });
});
