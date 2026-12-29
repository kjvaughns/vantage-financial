import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

// Opt-in live regression check: creates only a temporary applicant and removes it afterward.
const enabled = process.env["RUN_APPLICANT_DB_TESTS"] === "1";
describe.skipIf(!enabled)("applicant recruiter fallback", () => {
  let client: SupabaseClient<Database>;
  let applicantId: string | null = null;

  beforeAll(() => {
    client = createClient<Database>(process.env["SUPABASE_URL"]!, process.env["SUPABASE_SERVICE_ROLE_KEY"]!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
  });

  afterEach(async () => {
    if (applicantId) await client.from("applicants").delete().eq("id", applicantId);
    applicantId = null;
  });

  it("assigns the house recruiter on insert and when the recruiter is cleared", async () => {
    const { data: setting, error: settingError } = await client
      .from("system_settings")
      .select("value")
      .eq("key", "house_recruiter_profile_id")
      .single();
    if (settingError) throw settingError;
    const houseId = setting.value;
    expect(houseId).toBeTruthy();

    const { data: created, error: insertError } = await client
      .from("applicants")
      .insert({
        first_name: "Assignment",
        last_name: "Fallback Test",
        email: `assignment-${crypto.randomUUID()}@example.invalid`,
        consent_contact: false,
        referral_source: "self",
      })
      .select("id, assigned_recruiter_id, assigned_manager_id, original_recruiter_id, referred_by_profile_id")
      .single();
    if (insertError) throw insertError;
    applicantId = created.id;
    expect(created).toMatchObject({
      assigned_recruiter_id: houseId,
      assigned_manager_id: houseId,
      original_recruiter_id: null,
      referred_by_profile_id: null,
    });

    const { error: clearError } = await client.from("applicants").update({ assigned_recruiter_id: null }).eq("id", applicantId);
    if (clearError) throw clearError;
    const { data: restored, error: readError } = await client
      .from("applicants")
      .select("assigned_recruiter_id, assigned_manager_id")
      .eq("id", applicantId)
      .single();
    if (readError) throw readError;
    expect(restored).toMatchObject({ assigned_recruiter_id: houseId, assigned_manager_id: houseId });
  });
});
