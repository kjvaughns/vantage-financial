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
