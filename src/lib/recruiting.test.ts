import { describe, expect, it } from "vitest";
import { isClosedRecruitingStatus, RECRUITING_STATUSES } from "./recruiting";

describe("hiring decisions", () => {
  it("accepts a declined decision and treats it as closed for follow-ups", () => {
    expect(RECRUITING_STATUSES).toContain("declined");
    expect(isClosedRecruitingStatus("declined")).toBe(true);
  });
  it("treats independent InsuraCloud hires as closed for team follow-ups", () => {
    expect(RECRUITING_STATUSES).toContain("independent");
    expect(isClosedRecruitingStatus("independent")).toBe(true);
  });
  it("does not close pending, hired or follow-up applicants", () => {
    for (const status of ["pending", "hired", "follow_up", "no_show"]) {
      expect(isClosedRecruitingStatus(status)).toBe(false);
    }
  });
});