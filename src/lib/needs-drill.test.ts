import { describe, expect, it } from "vitest";
import { NEEDS_DRILL, scoreDrill } from "./needs-drill";

describe("needs drill", () => {
  it("counts a scenario only when both steps are right", () => {
    expect(scoreDrill([{ need: true, pivot: true }, { need: true, pivot: false }, { need: false, pivot: true }, { need: true, pivot: true }])).toEqual({ correct: 2, total: 4, percent: 50 });
  });
  it("every answer points at an existing option", () => {
    for (const s of NEEDS_DRILL) for (const st of [s.need, s.pivot]) expect(st.options[st.answer]).toBeTruthy();
  });
});

import { dailyDrillSet, NEEDS_DRILL as BANK } from "./needs-drill";
describe("daily needs drill set", () => {
  it("bank has 20 scenarios", () => expect(BANK.length).toBe(20));
  it("Monday is all core", () => expect(dailyDrillSet("d1", "Monday").every((x) => x.level === "core")).toBe(true));
  it("Friday is all harder", () => expect(dailyDrillSet("d5", "Friday").every((x) => x.level === "advanced")).toBe(true));
  it("Wednesday mixes 3 harder", () => expect(dailyDrillSet("d3", "Wednesday").filter((x) => x.level === "advanced").length).toBe(3));
  it("same day gives the same set", () => expect(dailyDrillSet("d2", "Tuesday")).toEqual(dailyDrillSet("d2", "Tuesday")));
  it("each set has 5 unique scenarios", () => expect(new Set(dailyDrillSet("d4", "Thursday").map((x) => x.id)).size).toBe(5));
});
