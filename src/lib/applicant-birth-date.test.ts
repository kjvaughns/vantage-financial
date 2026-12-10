import { describe, expect, it } from "vitest";
import { applicantAge, applicantExternalDestination, INSURACLOUD_AGENT_URL, routesToInsuraCloud, shouldSendIndependentAgentEmail } from "./applicant-birth-date";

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
  it("routes licensed applicants aged 36 and older to the independent welcome page", () => {
    expect(applicantExternalDestination("1990-12-10", true, today)).toBe("/independent");
  });
  it("sends the independent welcome email only to licensed applicants aged 36 and older", () => {
    expect(shouldSendIndependentAgentEmail("1990-12-10", true, today)).toBe(true);
    expect(shouldSendIndependentAgentEmail("1990-12-11", true, today)).toBe(false);
    expect(shouldSendIndependentAgentEmail("1990-12-10", false, today)).toBe(false);
    expect(shouldSendIndependentAgentEmail("1990-12-10", null, today)).toBe(false);
  });
  it("routes unlicensed applicants aged 36 and older directly to the course", () => {
    expect(applicantExternalDestination("1990-12-10", false, today)).toBe("https://getlicensed.insuracloud.ai/vantage");
  });
  it("waits for a license answer and leaves under-36 applicants on the normal application", () => {
    expect(applicantExternalDestination("1990-12-10", null, today)).toBeNull();
    expect(applicantExternalDestination("1990-12-11", true, today)).toBeNull();
    expect(applicantExternalDestination("1990-12-11", false, today)).toBeNull();
  });
});