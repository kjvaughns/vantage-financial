import { describe, expect, it } from "vitest";
import { needsNeedCheck, parseNeedFeedback, roleplayNameSchema } from "./roleplay-need";

const base = { difficulty: "advanced", status: "ready", mediaPath: "a/b.webm", feedback: null, transcriptRows: 12, createdAt: new Date().toISOString() };

describe("missed-need explanation", () => {
  it("is checked only for finished, saved Advanced calls", () => {
    expect(needsNeedCheck(base)).toBe(true);
    expect(needsNeedCheck({ ...base, difficulty: "intermediate" })).toBe(false);
    expect(needsNeedCheck({ ...base, difficulty: "beginner" })).toBe(false);
    expect(needsNeedCheck({ ...base, status: "interrupted" })).toBe(false);
    expect(needsNeedCheck({ ...base, status: "ended" })).toBe(false);
    expect(needsNeedCheck({ ...base, mediaPath: null })).toBe(false);
    expect(needsNeedCheck({ ...base, createdAt: new Date(Date.now() - 8 * 24 * 3600 * 1000).toISOString() })).toBe(false);
  });
  it("is never generated twice for the same call", () => {
    expect(needsNeedCheck({ ...base, feedback: { missed: false } })).toBe(false);
    expect(needsNeedCheck({ ...base, feedback: { missed: true, clientNeed: "x" } })).toBe(false);
  });
  it("reads a stored explanation and rejects malformed ones", () => {
    expect(parseNeedFeedback({ missed: true, clientNeed: "Burial cover", wentWrong: ["a"], expected: ["b"] })).toEqual({ missed: true, clientNeed: "Burial cover", wentWrong: ["a"], expected: ["b"] });
    expect(parseNeedFeedback({ missed: false })).toEqual({ missed: false, clientNeed: "", wentWrong: [], expected: [] });
    expect(parseNeedFeedback(null)).toBeNull();
    expect(parseNeedFeedback({ clientNeed: "x" })).toBeNull();
  });
  it("limits recording names to 80 characters", () => {
    expect(roleplayNameSchema.parse("  Best close  ")).toBe("Best close");
    expect(roleplayNameSchema.safeParse("x".repeat(81)).success).toBe(false);
  });
});
