import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

/** Caller-scoped, range-filtered calendar rows, including application-picked and rescheduled times. */
export async function calendarInterviews(supabase: SupabaseClient<Database>, from: string, to: string, scope: "mine" | "all", userId: string) {
  const query = () => {
    let q = supabase.from("applicants")
      .select("id, first_name, last_name, interview_at:applicant_interview_at, assigned_recruiter_id, interview_booking_confirmed_at, interview_same_day_confirmed_at")
      .not("applicant_interview_at", "is", null)
      .gte("applicant_interview_at", from).lte("applicant_interview_at", to)
      .order("applicant_interview_at").order("id");
    if (scope === "mine") q = q.eq("assigned_recruiter_id", userId);
    return q;
  };
  const first = await query().range(0, 499);
  if (first.error) throw new Error("Could not load interview appointments.");
  const rows = first.data ?? [];
  let count = rows.length;
  while (count > 0) {
    const next = await query().range(rows.length, rows.length + 499);
    if (next.error) throw new Error("Could not load interview appointments.");
    count = next.data?.length ?? 0;
    rows.push(...(next.data ?? []));
  }
  return rows;
}
