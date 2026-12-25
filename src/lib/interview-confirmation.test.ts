import { describe, expect, it, vi, beforeEach } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { interviewConfirmationError, interviewTime } from "./interview-confirmation";
import { saveInterviewConfirmation } from "./interview-confirmation.server";

const engine = vi.hoisted(() => ({ startSequence: vi.fn(), logActivity: vi.fn() }));
vi.mock("./recruiting/stage-engine.server", () => engine);
const rpc = vi.fn();
const client = { rpc } as unknown as SupabaseClient<Database>;
const id = "00000000-0000-4000-8000-000000000001";

beforeEach(() => { vi.clearAllMocks(); rpc.mockResolvedValue({ data: { ok: true, changed: true }, error: null }); });
describe("interview attendance confirmations", () => {
  it("requires a scheduled interview", () => {
    expect(interviewConfirmationError({})).toBe("Schedule the interview before confirming attendance.");
  });
  it("allows calendar and manual bookings", () => {
    expect(interviewConfirmationError({ scheduled_event_start: "2026-12-25T18:00:00Z" })).toBeNull();
    expect(interviewConfirmationError({ overview_scheduled_at: "2026-12-25T18:00:00Z" })).toBeNull();
  });
  it("counts the time picked on the application once the applicant is marked scheduled", () => {
    const picked = { requested_overview_at: "2026-12-29T19:00:00Z", calendly_scheduled_at: "2026-12-24T03:15:56Z" };
    expect(interviewTime(picked)).toBe("2026-12-29T19:00:00Z");
    expect(interviewConfirmationError(picked)).toBeNull();
  });
  it("keeps a picked time that was never booked locked", () => {
    expect(interviewConfirmationError({ requested_overview_at: "2026-12-29T19:00:00Z" })).toContain("Schedule the interview");
  });
  it("prefers the saved booking time over the picked time", () => {
    expect(interviewTime({ scheduled_event_start: "2026-12-30T19:00:00Z", requested_overview_at: "2026-12-29T19:00:00Z", calendly_scheduled_at: "2026-12-24T03:15:56Z" })).toBe("2026-12-30T19:00:00Z");
  });
  it("completed interviews are read-only", () => {
    expect(interviewConfirmationError({ overview_completed_at: "2026-12-25T18:00:00Z" })).toContain("read-only");
    expect(interviewConfirmationError({ scheduled_event_start: "2026-12-25T18:00:00Z" }, true)).toContain("read-only");
  });
  it.each(["booking", "same_day"] as const)("checks and unchecks %s without sending messages or moving stages", async (action) => {
    await saveInterviewConfirmation(client, id, action, true, "actor");
    expect(rpc).toHaveBeenLastCalledWith("set_interview_confirmation", { _id: id, _action: action, _value: true });
    await saveInterviewConfirmation(client, id, action, false, "actor");
    expect(rpc).toHaveBeenLastCalledWith("set_interview_confirmation", { _id: id, _action: action, _value: false });
    expect(engine.startSequence).not.toHaveBeenCalled();
    expect(engine.logActivity).not.toHaveBeenCalled();
  });
  it("never starts follow-up after an unauthorized or failed write", async () => {
    rpc.mockResolvedValue({ data: null, error: { message: "You cannot edit this applicant." } });
    await expect(saveInterviewConfirmation(client, id, "no_show", true, "actor")).rejects.toThrow("You cannot edit");
    expect(engine.startSequence).not.toHaveBeenCalled();
  });
  it("starts existing follow-up only after a successful No Show change", async () => {
    await saveInterviewConfirmation(client, id, "no_show", true, "actor");
    expect(engine.startSequence).toHaveBeenCalledWith(id, "no_show_followup", expect.any(String));
    expect(engine.logActivity).toHaveBeenCalledWith(id, "no_show", "Marked No Show — follow up started", {}, "actor");
  });
  it("does not restart follow-up when already No Show", async () => {
    rpc.mockResolvedValue({ data: { ok: true, changed: false }, error: null });
    await saveInterviewConfirmation(client, id, "no_show", true, "actor");
    expect(engine.startSequence).not.toHaveBeenCalled();
  });
  it("rejects a missing success result", async () => {
    rpc.mockResolvedValue({ data: null, error: null });
    await expect(saveInterviewConfirmation(client, id, "booking", true, "actor")).rejects.toThrow("Could not save");
  });
});
