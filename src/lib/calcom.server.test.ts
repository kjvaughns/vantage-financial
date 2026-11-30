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