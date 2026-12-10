import { describe, expect, it } from "vitest";
import { applicantAge, INSURACLOUD_AGENT_URL, routesToInsuraCloud } from "./applicant-birth-date";

describe("applicant date of birth", () => {
  const today = new Date("2026-12-10T12:00:00Z");
  it("calculates completed birthdays, not just the year difference", () => {
    expect(applicantAge("1986-12-10", today)).toBe(40);
    expect(applicantAge("1986-12-11", today)).toBe(39);
  });
  it("rejects invalid and future birth dates", () => {
    expect(applicantAge("2000-02-30", today)).toBeNull();
    expect(applicantAge("2027-01-01", today)).toBeNull();
    expect(applicantAge("", today)).toBeNull();
  });
  it("routes applicants to the requested destination starting on their 36th birthday", () => {
    expect(routesToInsuraCloud("1990-12-10", today)).toBe(true);
    expect(routesToInsuraCloud("1990-12-11", today)).toBe(false);
    expect(INSURACLOUD_AGENT_URL).toBe("https://insuracloud.ai/join/agency/0c079786a91cf4fc40cd282bc09fda48");
  });
});