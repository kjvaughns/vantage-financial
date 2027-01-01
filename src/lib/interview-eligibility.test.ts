import { describe, expect, it } from "vitest";
import { interviewBookingLocked, mayBookInterview } from "./interview-eligibility";

describe("licensing cost question", () => {
  it("unlicensed applicants book a 1:1 only after saying yes", () => {
    expect(mayBookInterview(false, true)).toBe(true);
    expect(mayBookInterview(false, false)).toBe(false);
    expect(mayBookInterview(false, null)).toBe(false);
  });
  it("licensed applicants are never asked and can always book", () => {
    expect(mayBookInterview(true, null)).toBe(true);
  });
  it("locks the private booking link only for an explicit no without a booking", () => {
    const base = { licensed: false, licensing_cost_ready: false, scheduled_event_id: null };
    expect(interviewBookingLocked(base)).toBe(true);
    expect(interviewBookingLocked({ ...base, licensing_cost_ready: null })).toBe(false);
    expect(interviewBookingLocked({ ...base, licensing_cost_ready: true })).toBe(false);
    expect(interviewBookingLocked({ ...base, licensed: true })).toBe(false);
    expect(interviewBookingLocked({ ...base, scheduled_event_id: "booked" })).toBe(false);
  });
});
