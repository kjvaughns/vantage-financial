import { describe, expect, it } from "vitest";
import { clampScore, expectedPillarsForDay, normalizePillars, overallScore } from "./coach-scoring";

describe("coach scoring", () => {
  it("clamps pillar scores to 1–10", () => {
    expect(clampScore(14)).toBe(10);
    expect(clampScore(0)).toBe(1);
    expect(clampScore("abc")).toBe(1);
    expect(clampScore(7.4)).toBe(7);
  });

  it("overall is the equal-weight average scaled to 100", () => {
    const all8 = normalizePillars(Object.fromEntries(["intro", "needs_analysis", "medical", "social", "bank", "close", "rapport", "tonality", "script"].map((k) => [k, { score: 8 }])));
    expect(overallScore(all8)).toBe(80);
  });

  it("applies pillar weights", () => {
    const s = normalizePillars({ intro: { score: 10 }, needs_analysis: { score: 10 }, medical: { score: 10 }, social: { score: 10 }, bank: { score: 10 }, close: { score: 4 }, rapport: { score: 10 }, tonality: { score: 10 }, script: { score: 10 } });
    // close explicitly weighted 3; intro/needs_analysis/tonality default to 3, rest to 1:
    // (10*14 + 4*3) / 17 = 8.94 → 89
    expect(overallScore(s, { close: 3 })).toBe(89);
  });

  it("zero weight removes a pillar", () => {
    const s = normalizePillars({ intro: { score: 2 } }); // others default to 1
    expect(overallScore(s, { intro: 0 })).toBe(10);
  });

  it("skips pillars the agent never attempted", () => {
    const s = normalizePillars({ intro: { status: "not_attempted", score: 1 }, needs_analysis: { status: "not_attempted" }, medical: { score: 8 }, social: { status: "not_attempted" }, bank: { score: 6 }, close: { status: "not_attempted" }, rapport: { score: 8 }, tonality: { score: 8 }, script: { score: 8 } });
    expect(s.intro.score).toBeNull();
    // medical 8 + bank 6 + rapport 8 + tonality 8*3 + script 8 = 54 / 7 = 7.71 → 77
    expect(overallScore(s)).toBe(77);
  });

  it("expected sections follow the training day", () => {
    expect(expectedPillarsForDay("Monday Intro + Needs Analysis")).toEqual(["intro", "needs_analysis", "rapport", "tonality", "script"]);
    expect(expectedPillarsForDay("Tuesday Medical")).toContain("social");
    expect(expectedPillarsForDay("Wednesday Full call")).toHaveLength(9);
  });
});

import { applyQuoteCheck, premiumMismatch, MISMATCH_CLOSE_CAP } from "./coach-scoring";

describe("quote vs. solidification check", () => {
  const graded = (closeStatus: "performed" | "not_attempted", score: number) => normalizePillars({ close: { status: closeStatus, score, to_fix: "" } });
  it("does not flag matching amounts, however they're said", () => {
    expect(premiumMismatch("$54.50", "54 dollars and 50 cents")).toBe(false);
    expect(applyQuoteCheck(graded("performed", 9), "$54.50", "$54.50").pillars.close.score).toBe(9);
  });
  it("flags and deducts when the solidified premium differs from the quote", () => {
    const r = applyQuoteCheck(graded("performed", 9), "$54.50", "$80.25");
    expect(r.mismatch).toBe(true);
    expect(r.pillars.close.score).toBe(MISMATCH_CLOSE_CAP);
    expect(r.pillars.close.to_fix).toMatch(/must match/);
  });
  it("does not grade the check when the call never reached solidification", () => {
    expect(premiumMismatch("$54.50", "")).toBe(false);
    const r = applyQuoteCheck(graded("not_attempted", 0), "$54.50", "$80.25");
    expect(r.mismatch).toBe(false);
    expect(r.pillars.close.score).toBeNull();
  });
});

import { expectedPillarsForReview } from "./coach-scoring";
describe("expectedPillarsForReview", () => {
  it("uses the linked training day instead of the scorecard title", () => {
    expect(expectedPillarsForReview({ source: "voice_practice", title: "AI practice · Intermediate", dayLabel: "Monday" })).toEqual(["intro", "needs_analysis", "rapport", "tonality", "script"]);
    expect(expectedPillarsForReview({ source: "homework", title: "Homework", dayLabel: "Tuesday" })).toContain("social");
    expect(expectedPillarsForReview({ source: "homework", title: "Homework", dayLabel: "Tuesday" })).not.toContain("close");
  });
  it("gives on-demand practice no homework expectations", () => {
    expect(expectedPillarsForReview({ source: "voice_practice", title: "Monday practice", dayLabel: "Monday", practiceOnly: true })).toBeUndefined();
  });
});

describe("Which practice calls are scored automatically", () => {
  it("scores calls of five minutes or more and holds shorter ones", async () => {
    const { autoScoresPractice } = await import("./coach-scoring");
    expect(autoScoresPractice(299)).toBe(false);
    expect(autoScoresPractice(300)).toBe(true);
    expect(autoScoresPractice(697)).toBe(true);
    expect(autoScoresPractice(null)).toBe(false);
  });
  it("treats a held call as finished so nothing keeps trying to score it", async () => {
    const { reviewSettled } = await import("./coach-scoring");
    expect(reviewSettled("not_scored")).toBe(true);
    expect(reviewSettled("done")).toBe(true);
    expect(reviewSettled("queued")).toBe(false);
    expect(reviewSettled("scoring")).toBe(false);
  });
});
