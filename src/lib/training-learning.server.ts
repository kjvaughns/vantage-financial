import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { requiresQuizPass } from "./training-learning";

/** Correct answers stay service-only for learners; verify caller-visible day before invoking. */
export async function assertTrainingQuizPassed(client: SupabaseClient<Database>, profileId: string, dayId: string, isRelease: boolean) {
  if (isRelease) return;
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: quiz, error } = await supabaseAdmin.from("training_day_quizzes").select("revision,is_published").eq("day_id", dayId).maybeSingle();
  if (error) throw new Error("Couldn't check your knowledge check.");
  if (!quiz?.is_published) return;
  const { data: pass, error: passError } = await client.from("training_quiz_attempts").select("id").eq("profile_id", profileId).eq("day_id", dayId).eq("revision", quiz.revision).eq("passed", true).limit(1).maybeSingle();
  if (passError) throw new Error("Couldn't check your quiz result.");
  if (requiresQuizPass(isRelease, quiz.is_published, !!pass)) throw new Error("Pass this day's knowledge check at 80% before submitting homework.");
}