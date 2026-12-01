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

const stop = new Set(["the", "a", "an", "of", "to", "and", "or", "for", "their", "they", "theyre", "its", "is", "are", "be", "that", "this", "with", "in", "on", "not", "so", "if", "he", "she", "his", "her", "your", "you", "have", "has", "will", "wont", "may", "might", "can", "only", "just", "all", "any", "some", "what", "why", "how", "when", "who", "which", "them", "him", "me", "my", "do", "does", "did", "from", "as", "at", "by", "it", "more", "than", "then", "but", "because", "about", "into", "out", "up", "get", "got", "make", "made", "been", "was", "were", "too", "very", "really", "probably", "likely", "almost", "certainly", "always", "never", "still", "yet", "already", "ever"]);
const sig = (s: string) => s.toLowerCase().replace(/[^a-z0-9$%\s'-]/g, " ").replace(/'/g, "").split(/\s+/).filter((w) => w.length > 2 && !stop.has(w));
/** Longest run of consecutive significant words two options share. */
function sharedRun(a: string, b: string) {
  const A = sig(a), B = new Set(sig(b));
  let best = 0, run = 0;
  for (const w of A) { run = B.has(w) ? run + 1 : 0; if (run > best) best = run; }
  return best;
}
const NO_NEED = /no (real )?need|wrap up the call|fully covered|covered for (life|free)|they're covered|he's covered|she's covered|no need/i;

describe("answer choices stay distinguishable", () => {
  it("no two choices in a question repeat the same 5-word script line", () => {
    for (const s of BANK) for (const k of ["need", "pivot"] as const) {
      const o = s[k].options;
      for (let i = 0; i < o.length; i++) for (let j = i + 1; j < o.length; j++)
        expect(sharedRun(o[i]!, o[j]!), `${s.id} ${k}: "${o[i]}" vs "${o[j]}"`).toBeLessThan(5);
    }
  });
  it("at most one choice per question says they're already covered", () => {
    for (const s of BANK) for (const k of ["need", "pivot"] as const)
      expect(s[k].options.filter((o) => NO_NEED.test(o)).length, `${s.id} ${k}`).toBeLessThanOrEqual(1);
  });
  it("at most one choice per question ends the call", () => {
    const END = /end the call|hang up|wrap up the call|drop it/i;
    for (const s of BANK) for (const k of ["need", "pivot"] as const)
      expect(s[k].options.filter((o) => END.test(o)).length, `${s.id} ${k}`).toBeLessThanOrEqual(1);
  });
  it("the inflation answer and the wrong-path answer are not near-duplicates", () => {
    for (const s of BANK) for (const o of s.need.options) {
      if (/won't keep up with rising final expense costs/i.test(o)) continue;
      expect(/may not cover what they bought/i.test(o), `confusable with the inflation answer: ${o}`).toBe(false);
    }
  });
});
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
