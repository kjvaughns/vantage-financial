import { describe, expect, it } from "vitest";
import { interviewText, interviewSmsHref, interviewTextEmailUrl, interviewTextKind } from "./interview-text";
const applicant = { first_name: "Jay Lee", scheduled_event_start: "2026-12-29T19:00:00Z" };
describe("manual interview text drafts", () => {
  it("uses the applicant first name, current signed-in full name and booked time", () => {
    expect(interviewText("booking", applicant, "KJ Vaughns").text).toBe("Yooo what’s good Jay! This is KJ Vaughns with Vantage Financial. Just saw you booked with us for Tuesday, December 29 at 1:00 PM CT. That time still works for you?");
  });
  it("uses the exact same-day wording", () => {
    expect(interviewText("same_day", applicant).text).toBe("Yoo Jay, we still good for today?");
  });
  it("handles summer Central Time and a rescheduled booking rather than the original picked time", () => {
    const a = { ...applicant, scheduled_event_start: "2026-07-02T23:00:00Z", requested_overview_at: "2026-07-01T23:00:00Z" };
    expect(interviewText("booking", a, "Sarah Bennett").text).toContain("Thursday, July 2 at 6:00 PM CT");
  });
  it("does not invent missing names, sender names, or interview times", () => {
    expect(interviewText("booking", {}, "KJ").error).toContain("first name");
    expect(interviewText("booking", applicant).error).toContain("profile name");
    expect(interviewText("booking", { first_name: "Jay" }, "KJ").error).toContain("Schedule");
  });
  it("normalizes phones and encodes text for Android and iOS", () => {
    expect(interviewSmsHref("(678) 620-7453", "Yoo Jay, good? & yes")).toBe("sms:+16786207453?body=Yoo%20Jay%2C%20good%3F%20%26%20yes");
    expect(interviewSmsHref("(678) 620-7453", "Hello", true)).toBe("sms:+16786207453&body=Hello");
    expect(interviewSmsHref("123", "Hello")).toBeNull();
    expect(interviewSmsHref(null, "Hello")).toBeNull();
  });
  it("email shortcuts retain only the applicant ID and draft type through login", () => {
    const url = new URL(interviewTextEmailUrl("https://vantage-financial.net/", "test-id", "booking"));
    expect(url.pathname).toBe("/login");
    const next = new URL(url.searchParams.get("next")!, url.origin);
    expect(next.pathname).toBe("/portal/applicants");
    expect(JSON.parse(next.searchParams.get("open")!)).toBe("test-id");
    expect(JSON.parse(next.searchParams.get("text")!)).toBe("booking");
    expect([...next.searchParams.keys()]).toEqual(["open", "text"]);
    expect(interviewTextKind("bad")).toBeUndefined();
  });
  it("preparing a draft does not change attendance promises or contact/consent", () => {
    const a = { ...applicant, interview_booking_confirmed_at: null, interview_same_day_confirmed_at: null, consent_contact: false };
    const before = structuredClone(a);
    interviewText("booking", a, "KJ");
    interviewText("same_day", a);
    expect(a).toEqual(before);
  });
});
