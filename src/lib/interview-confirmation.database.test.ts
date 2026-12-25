import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

// Opt-in live regression checks. Use only an approved test session; fixtures are deleted after each test.
const enabled = process.env["RUN_INTERVIEW_DB_TESTS"] === "1";
describe.skipIf(!enabled)("interview confirmation database rules", () => {
  let client: SupabaseClient<Database>;
  let id: string | undefined;
  const time = "2026-12-26T18:00:00+00:00";
  beforeEach(async () => {
    const token = process.env["INTERVIEW_TEST_AUTH_TOKEN"];
    const userId = process.env["INTERVIEW_TEST_USER_ID"];
    if (!token || !userId) throw new Error("A test session is required.");
    client = createClient<Database>(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, {
      global: { headers: { Authorization: `Bearer ${token}`, "User-Agent": "Mozilla/5.0" } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await client.from("applicants").insert({
      first_name: "Interview rule", last_name: "Temporary check", email: `interview-${crypto.randomUUID()}@example.invalid`,
      assigned_recruiter_id: userId, overview_scheduled_at: time, scheduled_event_start: time,
      scheduled_event_id: "temporary-booking", consent_contact: false,
    }).select("id").single();
    if (error) throw error;
    id = data.id;
  });
  afterEach(async () => {
    if (!id) return;
    const { data, error } = await client.from("applicants").delete().eq("id", id).select("id");
    if (error) throw error;
    expect(data).toHaveLength(1);
    id = undefined;
  });
  async function read() {
    const { data, error } = await client.from("applicants").select("interview_booking_confirmed_at,interview_same_day_confirmed_at,overview_completed_at,recruiting_status,consent_contact,communication_consent_version").eq("id", id!).single();
    if (error) throw error;
    return data;
  }
  async function patch(value: Database["public"]["Tables"]["applicants"]["Update"]) {
    const { error } = await client.from("applicants").update(value).eq("id", id!);
    if (error) throw error;
  }
  async function confirm(action: "booking" | "same_day" | "no_show", value = true) {
    const result = await client.rpc("set_interview_confirmation", { _id: id!, _action: action, _value: value });
    if (result.error) throw result.error;
  }
  async function both() { await confirm("booking"); await confirm("same_day"); }
  it("starts unchecked and never assumes communication consent", async () => {
    expect(await read()).toMatchObject({ interview_booking_confirmed_at: null, interview_same_day_confirmed_at: null, consent_contact: false, communication_consent_version: null });
  });
  it("saves independent checks and unchecks", async () => {
    await both(); await confirm("booking", false);
    expect((await read()).interview_booking_confirmed_at).toBeNull();
    expect((await read()).interview_same_day_confirmed_at).not.toBeNull();
  });
  it.each([
    ["time", { scheduled_event_start: "2026-12-27T18:00:00Z" }],
    ["booking", { scheduled_event_id: "replacement-booking" }],
    ["unscheduling", { overview_scheduled_at: null, scheduled_event_start: null }],
  ] as const)("resets both when %s changes", async (_, value) => {
    await both(); await patch(value);
    expect(await read()).toMatchObject({ interview_booking_confirmed_at: null, interview_same_day_confirmed_at: null });
    const { data, error } = await client.from("applicant_activities").select("summary").eq("applicant_id", id!).eq("event_type", "interview_confirmation");
    if (error) throw error;
    expect(data.some((row) => row.summary?.includes("reset"))).toBe(true);
  });
  it("retains confirmations on unrelated or identical booking writes", async () => {
    await both(); const original = await read();
    await patch({ city: "Test city", scheduled_event_start: time, scheduled_event_id: "temporary-booking", overview_scheduled_at: time });
    expect(await read()).toEqual(original);
  });
  it("resets a manual booking when its time changes", async () => {
    await patch({ scheduled_event_start: null, scheduled_event_id: null });
    await both(); await patch({ overview_scheduled_at: "2026-12-27T18:00:00Z" });
    expect(await read()).toMatchObject({ interview_booking_confirmed_at: null, interview_same_day_confirmed_at: null });
  });
  it("accepts the time picked on the application once marked scheduled, and keeps checks when the booking is filled in", async () => {
    await patch({ scheduled_event_start: null, scheduled_event_id: null, overview_scheduled_at: null, requested_overview_at: time });
    expect((await client.rpc("set_interview_confirmation", { _id: id!, _action: "booking", _value: true })).error?.message).toContain("Schedule the interview");
    await patch({ calendly_scheduled_at: "2026-12-24T03:15:56Z" });
    await both();
    await patch({ scheduled_event_start: time, scheduled_event_id: "temporary-booking", scheduled_event_seat_id: "temporary-seat" });
    const row = await read();
    expect(row.interview_booking_confirmed_at).not.toBeNull(); expect(row.interview_same_day_confirmed_at).not.toBeNull();
  });
  it("lets a second applicant share the same group session", async () => {
    const { data, error } = await client.from("applicants").insert({
      first_name: "Interview rule", last_name: "Temporary check", email: `interview-${crypto.randomUUID()}@example.invalid`,
      assigned_recruiter_id: process.env["INTERVIEW_TEST_USER_ID"]!, scheduled_event_start: time, scheduled_event_id: "temporary-booking", scheduled_event_seat_id: "second-seat", consent_contact: false,
    }).select("id").single();
    expect(error).toBeNull();
    if (data) expect((await client.from("applicants").delete().eq("id", data.id).select("id")).data).toHaveLength(1);
  });
  it("No Show preserves promises and is not interview completion", async () => {
    await both(); await confirm("no_show");
    const row = await read();
    expect(row.recruiting_status).toBe("no_show"); expect(row.overview_completed_at).toBeNull();
    expect(row.interview_booking_confirmed_at).not.toBeNull(); expect(row.interview_same_day_confirmed_at).not.toBeNull();
    expect(row.consent_contact).toBe(false);
  });
  it("completion clears only No Show and retains read-only confirmations", async () => {
    await both(); await confirm("no_show"); await patch({ overview_completed_at: time });
    expect((await read()).recruiting_status).toBe("pending");
    expect((await read()).interview_booking_confirmed_at).not.toBeNull();
    const denied = await client.rpc("set_interview_confirmation", { _id: id!, _action: "booking", _value: false });
    expect(denied.error?.message).toContain("read-only");
    await patch({ overview_completed_at: null, recruiting_status: "follow_up" });
    await patch({ overview_completed_at: time });
    expect((await read()).recruiting_status).toBe("follow_up");
  });
  it("pipeline interview completion also preserves promises and locks further edits", async () => {
    await both(); await confirm("no_show");
    const stage = await client.from("pipeline_stages").select("id").eq("slug", "interview-completed").single();
    if (stage.error) throw stage.error;
    await patch({ current_stage_id: stage.data.id });
    const row = await read();
    expect(row.overview_completed_at).not.toBeNull();
    expect(row.interview_booking_confirmed_at).not.toBeNull();
    expect(row.recruiting_status).toBe("pending");
    const denied = await client.from("applicants").update({ interview_booking_confirmed_at: null }).eq("id", id!);
    expect(denied.error?.message).toContain("read-only");
  });
  it("blocks checks for unscheduled applicants and anonymous callers", async () => {
    await patch({ scheduled_event_start: null, overview_scheduled_at: null, scheduled_event_id: null });
    const denied = await client.rpc("set_interview_confirmation", { _id: id!, _action: "same_day", _value: true });
    expect(denied.error?.message).toContain("Schedule the interview");
    const anon = createClient<Database>(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, { global: { headers: { "User-Agent": "Mozilla/5.0" } }, auth: { persistSession: false, autoRefreshToken: false } });
    expect((await anon.rpc("set_interview_confirmation", { _id: id!, _action: "booking", _value: true })).error).not.toBeNull();
  });
});

// The referenced applicant must be a fixture created for this check, never a real applicant.
describe.skipIf(process.env["RUN_INTERVIEW_DENIAL_TESTS"] !== "1")("readable applicant without editing permission", () => {
  it.each(["booking", "same_day", "no_show"] as const)("cannot save %s", async (action) => {
    const id = process.env["INTERVIEW_DENIED_APPLICANT_ID"];
    const token = process.env["INTERVIEW_TEST_AUTH_TOKEN"];
    if (!id || !token) throw new Error("An isolated fixture and test session are required.");
    const client = createClient<Database>(process.env["SUPABASE_URL"]!, process.env["SUPABASE_PUBLISHABLE_KEY"]!, {
      global: { headers: { Authorization: `Bearer ${token}`, "User-Agent": "Mozilla/5.0" } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const visible = await client.from("applicants").select("id,interview_booking_confirmed_at,interview_same_day_confirmed_at,recruiting_status").eq("id", id).single();
    expect(visible.error).toBeNull();
    const denied = await client.rpc("set_interview_confirmation", { _id: id, _action: action, _value: true });
    expect(denied.error).not.toBeNull();
    const after = await client.from("applicants").select("id,interview_booking_confirmed_at,interview_same_day_confirmed_at,recruiting_status").eq("id", id).single();
    expect(after.data).toEqual(visible.data);
  });
});
