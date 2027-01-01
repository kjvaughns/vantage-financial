import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  future: new Date(Date.now() + 2 * 86400_000).toISOString(),
  applicant: null as null | Record<string, unknown>,
  createCalBooking: vi.fn(async () => ({ ok: true as const, uid: "fresh-booking", seatUid: "fresh-seat", rescheduleUrl: null })),
  rescheduleCalBooking: vi.fn(async () => ({ ok: true as const, uid: "moved-booking", seatUid: "old-seat" })),
  fetchCalSlots: vi.fn(),
  leaveGroupSession: vi.fn(async () => true),
  calendarById: vi.fn(async () => ({ id: "group-calendar", format: "group" as const })),
  calendarForApplicantToken: vi.fn(async () => ({ id: "calendar-1", ownerId: null, username: "kjvaughns", eventSlug: "15min", timezone: "America/Chicago", apiKey: "test", custom: false, format: "one_on_one" as const })),
  stopSequence: vi.fn(async () => undefined),
  startSequence: vi.fn(async () => undefined),
  sendApplicantEmail: vi.fn(async () => undefined),
}));

vi.mock("@/integrations/supabase/client.server", () => ({
  supabaseAdmin: {
    from: (table: string) => table === "applicants" ? {
      select: () => ({
        eq: () => ({ is: () => ({ maybeSingle: async () => ({ data: mocks.applicant, error: null }) }) }),
      }),
      update: () => ({ eq: async () => ({ error: null }) }),
    } : {
      insert: async () => ({ error: null }),
    },
  },
}));
vi.mock("@/lib/calcom.server", () => ({
  fetchCalSlots: mocks.fetchCalSlots,
  createCalBooking: mocks.createCalBooking,
  rescheduleCalBooking: mocks.rescheduleCalBooking,
  leaveGroupSession: mocks.leaveGroupSession,
}));
vi.mock("@/lib/interview/calendar.server", () => ({ calendarById: mocks.calendarById, calendarForApplicantToken: mocks.calendarForApplicantToken }));
vi.mock("@/lib/recruiting/stage-engine.server", () => ({
  stopSequence: mocks.stopSequence,
  startSequence: mocks.startSequence,
  loadApplicant: async () => null,
  sendApplicantEmail: mocks.sendApplicantEmail,
}));

import { chooseNewInterviewTime } from "./reschedule.server";

const applicant = {
  id: "applicant-1",
  first_name: "Test",
  last_name: "Applicant",
  email: "applicant@example.com",
  phone: null,
  licensed: false,
  state: "TX",
  scheduled_event_id: "past-booking",
  scheduled_event_seat_id: "old-seat",
  scheduling_status: "scheduled",
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.fetchCalSlots.mockImplementation(async () => [{ startIso: mocks.future }]);
});

describe("chooseNewInterviewTime", () => {
  it("books a fresh time instead of rescheduling a past Cal.com booking", async () => {
    mocks.applicant = { ...applicant, scheduled_event_start: new Date(Date.now() - 86400_000).toISOString() };
    const result = await chooseNewInterviewTime({ token: "private-token-123", startIso: mocks.future });
    expect(result).toEqual({ ok: true, startIso: mocks.future });
    expect(mocks.createCalBooking).toHaveBeenCalledOnce();
    expect(mocks.rescheduleCalBooking).not.toHaveBeenCalled();
  });

  it("still reschedules an upcoming booking instead of creating a duplicate", async () => {
    mocks.applicant = { ...applicant, scheduled_event_start: new Date(Date.now() + 3 * 86400_000).toISOString() };
    const result = await chooseNewInterviewTime({ token: "private-token-123", startIso: mocks.future });
    expect(result).toEqual({ ok: true, startIso: mocks.future });
    expect(mocks.rescheduleCalBooking).toHaveBeenCalledWith("past-booking", mocks.future, "applicant@example.com", expect.anything(), "old-seat");
    expect(mocks.createCalBooking).not.toHaveBeenCalled();
  });

  it("moves someone from a group session to a 1:1 and releases only their seat", async () => {
    mocks.applicant = { ...applicant, scheduled_event_id: "shared-session", interview_calendar_id: "group-calendar", scheduled_event_start: new Date(Date.now() + 3 * 86400_000).toISOString() };
    const result = await chooseNewInterviewTime({ token: "private-token-123", startIso: mocks.future });
    expect(result.ok).toBe(true);
    expect(mocks.createCalBooking).toHaveBeenCalledOnce();
    expect(mocks.rescheduleCalBooking).not.toHaveBeenCalled();
    expect(mocks.leaveGroupSession).toHaveBeenCalledWith("shared-session", "old-seat", expect.objectContaining({ format: "group" }));
  });

  it("does not book someone who said they can't cover the licensing cost", async () => {
    mocks.applicant = { ...applicant, scheduled_event_id: null, scheduled_event_start: null, licensing_cost_ready: false };
    expect((await chooseNewInterviewTime({ token: "private-token-123", startIso: mocks.future })).ok).toBe(false);
    expect(mocks.createCalBooking).not.toHaveBeenCalled();
  });
});
