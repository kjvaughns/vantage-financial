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
  it("never puts the correct answer in the first slot", () => {
    for (let n = 0; n < 80; n++) for (const day of ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"])
      for (const s of dailyDrillSet("seed-" + n, day)) for (const k of ["need", "pivot"] as const) {
        const st = s[k];
        expect(st.answer).not.toBe(0);
        expect(st.options[st.answer]).toBeTruthy();
        const bank = BANK.find((b) => b.id === s.id)!;
        expect([...st.options].sort()).toEqual([...bank[k].options].sort());
      }
  });
  it("keeps the same positions on a repeat visit", () => {
    const a = dailyDrillSet("d3", "Wednesday"), b = dailyDrillSet("d3", "Wednesday");
    expect(a.map((x) => [x.id, x.need.answer, x.pivot.answer])).toEqual(b.map((x) => [x.id, x.need.answer, x.pivot.answer]));
  });
  it("spreads correct answers across more than one slot per set", () => {
    for (const day of ["Monday", "Friday"]) {
      const slots = dailyDrillSet("spread-" + day, day).flatMap((s) => [s.need.answer, s.pivot.answer]);
      expect(new Set(slots).size).toBeGreaterThan(1);
    }
  });
});
