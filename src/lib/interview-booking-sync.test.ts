import { describe, expect, it } from "vitest";
import { leftBooking, planBookingSync, upcomingByEmail, validCalSignature, type CalBooking } from "./interview-booking-sync";

const NOW = Date.parse("2026-12-29T00:05:00Z");
const ids = new Set([10]);
const booking = (over: Partial<CalBooking>): CalBooking => ({ uid: "new", status: "accepted", start: "2027-01-05T19:00:00.000Z", eventTypeId: 10, createdAt: "2026-12-29T00:00:29Z", attendees: [{ email: "Nihal@Example.com", seatUid: "seat-2" }], ...over });

describe("Cal.com booking sync", () => {
  it("moves the applicant to the time they rescheduled to in Cal.com", () => {
    const mine = upcomingByEmail([booking({})], ids, NOW).get("nihal@example.com") ?? [];
    const plan = planBookingSync({ scheduled_event_id: "old", scheduled_event_seat_id: null, scheduled_event_start: "2026-12-15T00:00:00+00:00" }, mine);
    expect(plan).toEqual({ kind: "moved", booking: { uid: "new", seatUid: "seat-2", startIso: "2027-01-05T19:00:00.000Z", eventTypeId: 10, createdAt: "2026-12-29T00:00:29Z" } });
  });

  it("leaves an applicant alone when the portal already matches Cal.com", () => {
    const mine = upcomingByEmail([booking({})], ids, NOW).get("nihal@example.com") ?? [];
    expect(planBookingSync({ scheduled_event_id: "new", scheduled_event_seat_id: "seat-2", scheduled_event_start: "2027-01-05T19:00:00+00:00" }, mine)).toEqual({ kind: "none" });
    expect(planBookingSync({ scheduled_event_id: "new", scheduled_event_seat_id: null, scheduled_event_start: "2027-01-05T19:00:00+00:00" }, mine)).toEqual({ kind: "seat", seatUid: "seat-2" });
  });

  it("keeps the saved booking when it is still upcoming alongside another one", () => {
    const mine = upcomingByEmail([booking({ uid: "a", start: "2026-12-30T19:00:00Z", createdAt: "2026-12-20T00:00:00Z" }), booking({ uid: "b" })], ids, NOW).get("nihal@example.com") ?? [];
    expect(planBookingSync({ scheduled_event_id: "a", scheduled_event_seat_id: "seat-2", scheduled_event_start: "2026-12-30T19:00:00Z" }, mine)).toEqual({ kind: "none" });
  });

  it("ignores past, canceled and unrelated-event bookings", () => {
    const map = upcomingByEmail([booking({ start: "2026-12-28T19:00:00Z" }), booking({ status: "cancelled" }), booking({ eventTypeId: 99 })], ids, NOW);
    expect(map.size).toBe(0);
    expect(planBookingSync({ scheduled_event_id: "old", scheduled_event_seat_id: null, scheduled_event_start: null }, [])).toEqual({ kind: "none" });
  });

  it("treats a booking as canceled only when Cal.com shows the applicant left it", () => {
    expect(leftBooking(null, "a@b.com")).toBe(false);
    expect(leftBooking({ uid: "x", start: "", status: "accepted" }, "a@b.com")).toBe(false);
    expect(leftBooking({ uid: "x", start: "", status: "accepted", attendees: [{ email: "A@B.com" }] }, "a@b.com")).toBe(false);
    expect(leftBooking({ uid: "x", start: "", status: "accepted", attendees: [{ email: "other@b.com" }] }, "a@b.com")).toBe(true);
    expect(leftBooking({ uid: "x", start: "", status: "cancelled", attendees: [{ email: "a@b.com" }] }, "a@b.com")).toBe(true);
  });

  it("accepts only notices signed with the shared secret", async () => {
    const good = await sign("{}", "secret");
    expect(await validCalSignature("{}", good, "secret")).toBe(true);
    expect(await validCalSignature('{"a":1}', good, "secret")).toBe(false);
    expect(await validCalSignature("{}", good, "other")).toBe(false);
    expect(await validCalSignature("{}", null, "secret")).toBe(false);
  });
});

async function sign(body: string, secret: string) {
  const { createHmac } = await import("node:crypto");
  return createHmac("sha256", secret).update(body).digest("hex");
}
