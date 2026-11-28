import { describe, expect, it } from "vitest";
import { lessonCompletion } from "./learning-profile";
describe("Profile course progress", () => {
  it("counts completed lessons once and ignores removed or unavailable lessons", () => {
    expect(lessonCompletion(["a", "b", "c", "d"], ["a", "a", "b", "removed"])).toEqual({ total: 4, completed: 2, percent: 50 });
  });
  it("does not claim empty courses are complete", () => {
    expect(lessonCompletion([], [])).toEqual({ total: 0, completed: 0, percent: 0 });
  });
});