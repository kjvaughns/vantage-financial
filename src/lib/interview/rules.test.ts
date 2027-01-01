import { describe, expect, it } from "vitest";
import { canManageCalendar, matchesCalendar, bookingPayload, isGroupEvent, pickByAudience } from "./rules";
describe("1:1 interviews only", () => {
  it("recognizes a Cal.com event that seats several people at once", () => {
    expect(isGroupEvent({ disabled: false, seatsPerTimeSlot: 50 })).toBe(true);
  });
  it("accepts events with one person per time", () => {
    expect(isGroupEvent({ disabled: true, seatsPerTimeSlot: 50 })).toBe(false);
    expect(isGroupEvent({ disabled: false, seatsPerTimeSlot: 1 })).toBe(false);
    expect(isGroupEvent()).toBe(false);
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
  const rows = [{ id: "unlicensed-event", audience: "unlicensed" }, { id: "one", audience: "licensed" }];
  it("licensed applicants without a recruiter get the 1:1 call", () => {
    expect(pickByAudience(rows, true)?.id).toBe("one");
  });
  it("unlicensed applicants without a recruiter get the unlicensed event", () => {
    expect(pickByAudience(rows, false)?.id).toBe("unlicensed-event");
  });
  it("agency strategy calls route as licensed", () => {
    expect(pickByAudience(rows, null)?.id).toBe("one");
  });
});
