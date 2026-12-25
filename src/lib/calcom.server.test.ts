import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/interview/calendar.server", () => ({ primaryCalendar: () => calendar }));
const calendar = { id: null, ownerId: null, username: "kjvaughns", eventSlug: "15min", timezone: "America/Chicago", apiKey: "test-key", custom: false, format: "one_on_one" as const };
import { fetchCalSlots, createCalBooking, rescheduleCalBooking } from "./calcom.server";

afterEach(() => vi.unstubAllGlobals());
describe("interview reservation enforcement", () => {
  it("removes reserved slots from availability but preserves group availability", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => new Response(JSON.stringify({ data: { "2026-12-01": [
      { start: "2026-12-01T00:00:00Z" }, { start: "2026-12-01T00:15:00Z" }, { start: "2026-12-01T00:30:00Z" },
    ] } }))));
    expect((await fetchCalSlots(calendar)).map((slot) => slot.startIso)).toEqual(["2026-12-01T00:30:00.000Z"]);
    expect(await fetchCalSlots({ ...calendar, format: "group" })).toHaveLength(3);
  });
  it("rejects direct new bookings without contacting Cal.com", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const result = await createCalBooking({ startIso: "2026-12-01T00:00:00Z", name: "Applicant", email: "applicant@example.com" }, calendar);
    expect(result.ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
  it("rejects rescheduling into Thursday 6:15 PM without contacting Cal.com", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect((await rescheduleCalBooking("test-booking", "2026-12-04T00:15:00Z", "applicant@example.com", calendar)).ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
describe("group session seats", () => {
  const group = { ...calendar, format: "group" as const };
  const session = { uid: "shared-session", attendees: [{ email: "first@example.com", seatUid: "seat-1" }, { email: "Applicant@Example.com", seatUid: "seat-2" }] };
  it("returns the shared session and the applicant's own seat", async () => {
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => new Response(JSON.stringify({ data: session }))));
    expect(await createCalBooking({ startIso: "2026-12-29T19:00:00Z", name: "Applicant", email: "applicant@example.com" }, group))
      .toMatchObject({ ok: true, uid: "shared-session", seatUid: "seat-2" });
  });
  it("moves only the applicant's seat when rescheduling", async () => {
    const fetchMock = vi.fn().mockImplementation(async () => new Response(JSON.stringify({ data: { uid: "next-session", seatUid: "seat-9" } })));
    vi.stubGlobal("fetch", fetchMock);
    expect(await rescheduleCalBooking("shared-session", "2026-12-31T19:00:00Z", "applicant@example.com", group, "seat-2")).toEqual({ ok: true, uid: "next-session", seatUid: "seat-9" });
    expect(JSON.parse(fetchMock.mock.calls[0]?.[1]?.body as string)).toEqual({ start: "2026-12-31T19:00:00.000Z", seatUid: "seat-2" });
  });
  it("never moves a whole group session when the seat is unknown", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    expect((await rescheduleCalBooking("shared-session", "2026-12-31T19:00:00Z", "applicant@example.com", group)).ok).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
