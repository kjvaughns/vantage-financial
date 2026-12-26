import { describe, expect, it } from "vitest";
import { isPastInterviewBooking } from "./interview-reschedule";

const now = new Date("2026-12-26T17:42:00.000Z").getTime();

describe("past interview bookings", () => {
  it("creates a fresh booking when the original interview has passed", () => {
    expect(isPastInterviewBooking("2026-12-23T19:00:00.000Z", now)).toBe(true);
  });

  it("keeps an upcoming interview on the normal reschedule path", () => {
    expect(isPastInterviewBooking("2026-12-29T19:00:00.000Z", now)).toBe(false);
  });

  it("keeps unknown or invalid original times on the normal reschedule path", () => {
    expect(isPastInterviewBooking(null, now)).toBe(false);
    expect(isPastInterviewBooking("not-a-date", now)).toBe(false);
  });
});
