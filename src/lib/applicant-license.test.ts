import { describe, expect, it } from "vitest";
import { isLicensedApplicant, type ApplicantStageInfo } from "./applicant-license";

const stages: Record<string, ApplicantStageInfo> = {
  applied: { name: "Applied", color: "#888", slug: "applied" },
  interview: { name: "Interview Completed", color: "#888", slug: "interview-completed" },
  onboarding: { name: "Onboarding", color: "#888", slug: "onboarding" },
  training: { name: "Training", color: "#888", slug: "training" },
  active: { name: "Active Agent", color: "#888", slug: "active-agent" },
};

describe("isLicensedApplicant", () => {
  it("counts an applicant flagged licensed as licensed", () => {
    expect(isLicensedApplicant({ licensed: true, current_stage_id: "applied" }, stages)).toBe(true);
  });

  it("counts an applicant in onboarding or later as licensed", () => {
    expect(isLicensedApplicant({ licensed: false, current_stage_id: "onboarding" }, stages)).toBe(
      true,
    );
    expect(isLicensedApplicant({ licensed: false, current_stage_id: "training" }, stages)).toBe(
      true,
    );
    expect(isLicensedApplicant({ licensed: false, current_stage_id: "active" }, stages)).toBe(true);
  });

  it("counts an earlier-stage applicant as unlicensed", () => {
    expect(isLicensedApplicant({ licensed: false, current_stage_id: "applied" }, stages)).toBe(
      false,
    );
    expect(
      isLicensedApplicant({ licensed: false, current_stage_id: "interview" }, stages),
    ).toBe(false);
  });

  it("counts an applicant with no stage or an unknown stage as unlicensed", () => {
    expect(isLicensedApplicant({ licensed: false, current_stage_id: null }, stages)).toBe(false);
    expect(isLicensedApplicant({ licensed: false, current_stage_id: "nope" }, stages)).toBe(false);
  });
});
