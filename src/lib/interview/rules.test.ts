import { describe, expect, it } from "vitest";
import { canManageCalendar, matchesCalendar, bookingPayload, isReservedInterviewSlot, hasGroupCapacity, pickByAudience } from "./rules";
describe("group seat capacity", () => {
  it("keeps a 50-seat group configured for multiple attendees", () => {
    expect(hasGroupCapacity({ disabled: false, seatsPerTimeSlot: 50 })).toBe(true);
  });
  it("rejects disabled or single-seat group events", () => {
    expect(hasGroupCapacity({ disabled: true, seatsPerTimeSlot: 50 })).toBe(false);
    expect(hasGroupCapacity({ disabled: false, seatsPerTimeSlot: 1 })).toBe(false);
    expect(hasGroupCapacity()).toBe(false);
  });
});
describe("team interview calendar rules", () => {
  it("allows leaders and managers to manage their own connections", () => {
    expect(canManageCalendar("leader", ["leader"], "leader")).toBe(true);
    expect(canManageCalendar("manager", ["manager"], "manager")).toBe(true);
    expect(canManageCalendar("agent", ["agent"], "agent")).toBe(false);
  });
  it("only super admins can edit another leader connection", () => {
    expect(canManageCalendar("owner", ["super_admin"], "leader")).toBe(true);
    expect(canManageCalendar("owner", ["admin"], "leader")).toBe(false);
    expect(canManageCalendar("a", ["leader"], "b")).toBe(false);
  });
  it("rejects slots displayed for a different calendar", () => {
    expect(matchesCalendar("pranav", "kj")).toBe(false);
    expect(matchesCalendar(null, "pranav")).toBe(false);
    expect(matchesCalendar("pranav", "pranav")).toBe(true);
    expect(matchesCalendar(null, null)).toBe(true);
  });
  it("books a leader owned event without the company event required fields", () => {
    const result = bookingPayload({ startIso: "2026-11-19T18:00:00Z", name: "Applicant", email: "applicant@example.com", licensed: true }, { username: "leader", eventSlug: "interview", eventTypeId: 42, timezone: "America/New_York", custom: true });
    expect("eventTypeId" in result ? result.eventTypeId : undefined).toBe(42);
    expect(result.attendee.timeZone).toBe("America/New_York");
    expect(result.bookingFieldsResponses).not.toHaveProperty("Recruit-Status");
  });
  it("preserves required company booking questions on primary fallback", () => {
    expect(bookingPayload({ startIso: "2026-11-19T18:00:00Z", name: "Applicant", email: "applicant@example.com", licensed: false }, { username: "kjvaughns", eventSlug: "15min", timezone: "America/Chicago", custom: false }).bookingFieldsResponses["Recruit-Status"]).toBe("Unlicensed");
  });
});

import { audienceCovers, audienceConflict } from "./rules";
describe("reserved group-call times", () => {
  it.each(["2026-12-01T19:00:00Z", "2026-12-01T19:15:00Z", "2026-12-02T19:00:00Z", "2026-12-02T19:15:00Z"])("blocks Tuesday/Wednesday 1:00 and 1:15 PM Central: %s", (iso) => {
    expect(isReservedInterviewSlot(iso, { username: "kjvaughns", format: "one_on_one" })).toBe(true);
  });
  it("keeps Tuesday 1:30 PM Central open", () => {
    expect(isReservedInterviewSlot("2026-12-01T19:30:00Z", { username: "kjvaughns", format: "one_on_one" })).toBe(false);
  });
  const calendar = { username: "kjvaughns", format: "one_on_one" as const };
  it.each(["2026-12-01T00:00:00Z", "2026-12-01T00:15:00Z", "2026-12-04T00:00:00Z", "2026-12-04T00:15:00Z"])("blocks Monday/Thursday 6:00 and 6:15 PM Central: %s", (iso) => {
    expect(isReservedInterviewSlot(iso, calendar)).toBe(true);
  });
  it.each(["2027-07-06T23:00:00Z", "2027-07-06T23:15:00Z", "2027-07-08T23:00:00Z", "2027-07-08T23:15:00Z"])("observes Central daylight saving time: %s", (iso) => {
    // July 6 is Tuesday; July 8 is Thursday.
    expect(isReservedInterviewSlot(iso, calendar)).toBe(iso.startsWith("2027-07-08"));
  });
  it("leaves group events available", () => {
    expect(isReservedInterviewSlot("2026-12-01T00:00:00Z", { ...calendar, format: "group" })).toBe(false);
  });
  it("does not affect another leader", () => {
    expect(isReservedInterviewSlot("2026-12-01T00:15:00Z", { ...calendar, username: "another-leader" })).toBe(false);
  });
  it.each(["2026-12-01T00:30:00Z", "2026-11-30T23:45:00Z", "2026-12-02T00:00:00Z"])("preserves other times: %s", (iso) => {
    expect(isReservedInterviewSlot(iso, calendar)).toBe(false);
  });
});
describe("leader calendar audiences", () => {
  it("an unlicensed-only link passes licensed applicants upline", () => {
    expect(audienceCovers("unlicensed", true)).toBe(false);
    expect(audienceCovers("unlicensed", false)).toBe(true);
  });
  it("a both link takes licensed and unlicensed applicants", () => {
    expect(audienceCovers("both", true)).toBe(true);
    expect(audienceCovers("both", false)).toBe(true);
  });
  it("allows separate licensed and unlicensed events", () => expect(audienceConflict(["licensed", "unlicensed"])).toBeNull());
  it("rejects two events for the same applicants", () => {
    expect(audienceConflict(["both", "unlicensed"])).not.toBeNull();
    expect(audienceConflict(["licensed", "licensed"])).not.toBeNull();
  });
});
describe("company fallback routing by license", () => {
  const rows = [{ id: "group", audience: "unlicensed" }, { id: "one", audience: "licensed" }];
  it("licensed applicants without a recruiter get the 1:1 call", () => {
    expect(pickByAudience(rows, true)?.id).toBe("one");
  });
  it("unlicensed applicants without a recruiter get the group interview", () => {
    expect(pickByAudience(rows, false)?.id).toBe("group");
  });
  it("agency strategy calls route as licensed", () => {
    expect(pickByAudience(rows, null)?.id).toBe("one");
  });
});
