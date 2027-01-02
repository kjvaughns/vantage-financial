import { describe, expect, it } from "vitest";
import { isAvailableLicensingDate, licensingFollowUpDate } from "./licensing-follow-up";

describe("licensing follow-up date", () => {
  it("keeps the chosen day for someone who cannot cover the cost", () => {
    expect(licensingFollowUpDate(false, false, "2027-01-15")).toBe("2027-01-15");
  });
  it("allows applying without choosing a date", () => {
    expect(licensingFollowUpDate(false, false, undefined)).toBeNull();
  });
  it("does not save a hidden date after changing the licensing answer", () => {
    expect(licensingFollowUpDate(false, true, "2027-01-15")).toBeNull();
    expect(licensingFollowUpDate(true, false, "2027-01-15")).toBeNull();
  });
  it("rejects invalid calendar dates", () => {
    expect(() => licensingFollowUpDate(false, false, "2027-02-30")).toThrow();
  });
  it("offers today and future days but not past days", () => {
    const today = new Date(2027, 0, 2, 20);
    expect(isAvailableLicensingDate(new Date(2027, 0, 2), today)).toBe(true);
    expect(isAvailableLicensingDate(new Date(2027, 0, 15), today)).toBe(true);
    expect(isAvailableLicensingDate(new Date(2027, 0, 1), today)).toBe(false);
  });
});