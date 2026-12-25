import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import type { InterviewConfirmationAction } from "./interview-confirmation";

export async function saveInterviewConfirmation(
  supabase: SupabaseClient<Database>, id: string, action: InterviewConfirmationAction, value: boolean, userId: string,
) {
  const { data, error } = await supabase.rpc("set_interview_confirmation", { _id: id, _action: action, _value: value });
  if (error) throw new Error(error.message);
  if (!data || typeof data !== "object" || Array.isArray(data) || data["ok"] !== true) {
    throw new Error("Could not save the interview change.");
  }
  if (action === "no_show" && data["changed"] === true) {
    const engine = await import("./recruiting/stage-engine.server");
    await engine.startSequence(id, "no_show_followup", new Date().toISOString());
    await engine.logActivity(id, "no_show", "Marked No Show — follow up started", {}, userId);
  }
  return { ok: true as const };
}
