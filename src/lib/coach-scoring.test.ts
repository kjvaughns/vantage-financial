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

import { applyQuoteCheck, expectedPillarsForReview, expectedPillarsForSections, premiumCents, premiumMismatch, scriptLeadType, MISMATCH_CLOSE_CAP } from "./coach-scoring";
describe("quote vs solidification check", () => {
  const graded = (status: "performed" | "not_attempted", score: number) => normalizePillars(Object.fromEntries(["intro", "needs_analysis", "medical", "social", "bank", "close", "rapport", "tonality", "script"].map((k) => [k, { status, score }])));
  const check = (quoted: string, solidified: string, lines: { quoted_line?: string; solidified_line?: string } = {}) => ({ quoted_monthly: quoted, solidified_monthly: solidified, ...lines });
  it("passes when the amounts match in any format", () => {
    expect(premiumMismatch("$54.50", "54 dollars and 50 cents")).toBe(false);
    expect(applyQuoteCheck(graded("performed", 9), check("$54.50", "$54.50")).pillars.close.score).toBe(9);
  });
  it("flags and deducts when the solidified premium differs from the quote", () => {
    const r = applyQuoteCheck(graded("performed", 9), check("$54.50", "$80.25"));
    expect(r.mismatch).toBe(true);
    expect(r.pillars.close.score).toBe(MISMATCH_CLOSE_CAP);
    expect(r.pillars.close.to_fix).toContain("Quoted $54.50/mo but solidified $80.25/mo");
  });
  it("never flags a missing recap and never grades an unattempted Close", () => {
    expect(premiumMismatch("$54.50", "")).toBe(false);
    expect(applyQuoteCheck(graded("performed", 9), check("$54.50", "")).mismatch).toBe(false);
    const r = applyQuoteCheck(graded("not_attempted", 0), check("$54.50", "$80.25"));
    expect(r.mismatch).toBe(false);
    expect(r.pillars.close.score).toBeNull();
  });
  it("reads the monthly price when the coverage amount is mentioned with it", () => {
    expect(premiumCents("$20,000 for $55 a month")).toBe(5500);
    expect(premiumCents("$100 per month")).toBe(10000);
    expect(premiumCents("$85.75")).toBe(8575);
    expect(premiumCents("$20,000 and $55")).toBeNull();
  });
  it("falls back to the quoted transcript line when the price itself is unreadable", () => {
    const r = applyQuoteCheck(graded("performed", 9), check("eighty", "$55", { quoted_line: "That would only come in at about $80 a month." }));
    expect(r.mismatch).toBe(true);
    expect(r.pillars.close.to_fix).toContain("Quoted $80/mo but solidified $55/mo");
  });
  it("handles several quotes: the accepted step-down matching the recap is not a mismatch", () => {
    const transcript = "It comes in at about $100 a month. Still too high. Looks like $10,000 would only be about $55 a month. Okay. So write down $10,000 and the monthly payment is $55.";
    expect(applyQuoteCheck(graded("performed", 9), check("$55", "$55"), transcript).mismatch).toBe(false);
    expect(applyQuoteCheck(graded("performed", 9), check("$55", "$100"), transcript).mismatch).toBe(true);
  });
  it("ignores a price that was never said on the call", () => {
    const transcript = "That would be about $55 a month. Okay. So the monthly payment is $55.";
    expect(applyQuoteCheck(graded("performed", 9), check("$55", "$65"), transcript).mismatch).toBe(false);
  });
});

describe("expectedPillarsForReview", () => {
  it("uses the linked training day's saved sections, whatever the day or call is named", () => {
    expect(expectedPillarsForReview({ source: "voice_practice", title: "AI practice · Intermediate", day: { sections: ["intro", "needs_analysis"] } })).toEqual(["intro", "needs_analysis", "rapport", "tonality", "script"]);
    const second = expectedPillarsForReview({ source: "homework", title: "Day 2 homework", day: { sections: ["social", "medical", "intro", "needs_analysis"] } });
    expect(second).toContain("social");
    expect(second).not.toContain("close");
  });
  it("expects a full call when the linked day has no sections saved, even with a weekday in the title", () => {
    expect(expectedPillarsForReview({ source: "homework", title: "Monday redo", day: { sections: null } })).toHaveLength(9);
    expect(expectedPillarsForSections([])).toHaveLength(9);
  });
  it("falls back to the title only for reviews with no linked day", () => {
    expect(expectedPillarsForReview({ source: "homework", title: "Monday Intro + Needs Analysis" })).toEqual(["intro", "needs_analysis", "rapport", "tonality", "script"]);
  });
  it("sets no homework expectations for on-demand practice or other uploads", () => {
    expect(expectedPillarsForReview({ source: "voice_practice", title: "Monday practice", day: { sections: ["intro"] }, practiceOnly: true })).toBeUndefined();
    expect(expectedPillarsForReview({ source: "upload", title: "Monday call" })).toBeUndefined();
  });
});

describe("script lead types", () => {
  it("reads the lead type from a script title", () => {
    expect(scriptLeadType("VANTAGE VET SCRIPT")).toBe("veteran");
    expect(scriptLeadType("VANTAGE FEX OBJECTION SHEET")).toBe("final_expense");
    expect(scriptLeadType("Rebuttal cheat sheet")).toBeNull();
  });
});
