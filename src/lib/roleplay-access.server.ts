import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { assertTrainingQuizPassed } from "./training-learning.server";
import { createProspectScenario, publicProspectClient, type ProspectScenario } from "./roleplay-scenario.server";
import { allowedRoleplayDifficulties, homeworkDifficulty, meetsHomeworkDifficulty, roleplaySetupSchema, type RoleplayTranscript } from "./roleplay";
import { z } from "zod";

export async function hashVoiceTicket(ticket: string) {
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ticket))), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function assertRoleplayAccess(client: SupabaseClient<Database>, profileId: string, dayId: string, practiceOnly = false) {
  const { data: profile, error: profileError } = await client.from("profiles").select("is_active").eq("id", profileId).maybeSingle();
  if (profileError || !profile?.is_active) throw new Error("This account isn't active.");
  const { data: day, error } = await client.from("training_days").select("id,title,slug,day_label,is_release,is_published").eq("id", dayId).eq("is_published", true).maybeSingle();
  if (error || !day) throw new Error("This training day isn't available.");
  if (practiceOnly) return day;
  const { data: applicant, error: applicantError } = await client.from("applicants").select("onboarding_completed_at,training_unlocked_at").eq("portal_profile_id", profileId).order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (applicantError) throw new Error("Couldn't check training access.");
  if (applicant && !applicant.onboarding_completed_at && !applicant.training_unlocked_at) throw new Error("Complete onboarding before starting practice.");
  await assertTrainingQuizPassed(client, profileId, dayId, day.is_release);
  return day;
}

/** Storylines from this trainee's latest calls at the same difficulty, so the next call draws a different one. */
async function recentStorylines(admin: SupabaseClient<Database>, profileId: string, difficulty: string): Promise<string[]> {
  const { data: attempts } = await admin.from("training_roleplay_attempts").select("id").eq("profile_id", profileId).eq("difficulty", difficulty).order("created_at", { ascending: false }).limit(4);
  const ids = (attempts ?? []).map(row => row.id);
  if (!ids.length) return [];
  const { data: tickets } = await admin.from("training_voice_tickets").select("persona").in("attempt_id", ids);
  return (tickets ?? []).flatMap(row => {
    const id = (row.persona as { storyline?: { id?: unknown } } | null)?.storyline?.id;
    return typeof id === "string" ? [id] : [];
  });
}

export async function prepareRoleplay(client: SupabaseClient<Database>, profileId: string, raw: unknown) {
  const data = roleplaySetupSchema.parse(raw);
  const day = await assertRoleplayAccess(client, profileId, data.dayId, data.practiceOnly);
  if (!data.practiceOnly && !meetsHomeworkDifficulty(data.difficulty, homeworkDifficulty(day))) throw new Error(`This day accepts ${allowedRoleplayDifficulties(homeworkDifficulty(day)).join(" or ")} difficulty. Choose an allowed difficulty before starting.`);
  const { loadProspectLearning } = await import("./prospect-learning.server");
  const learningGuidance = await loadProspectLearning(client);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const scenario = createProspectScenario(data, new Date(), { avoidStorylines: await recentStorylines(supabaseAdmin, profileId, data.difficulty) });
  const ticket = crypto.randomUUID() + crypto.randomUUID();
  const { data: attempt, error } = await supabaseAdmin.from("training_roleplay_attempts").insert({ profile_id: profileId, day_id: data.dayId, practice_only: data.practiceOnly, lead_type: data.leadType, difficulty: data.difficulty, coverage: scenario.coverage }).select("id").single();
  if (error) throw new Error("Couldn't prepare voice practice.");
  const { error: ticketError } = await supabaseAdmin.from("training_voice_tickets").insert({ attempt_id: attempt.id, token_hash: await hashVoiceTicket(ticket), persona: { ...scenario, learningGuidance } });
  if (ticketError) throw new Error("Couldn't prepare a secure voice connection.");
  return { attemptId: attempt.id, ticket, profileId, client: publicProspectClient(scenario) };
}

export async function claimRoleplayTicket(ticket: unknown) {
  const value = z.string().min(60).max(100).parse(ticket);
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: id, error } = await supabaseAdmin.rpc("claim_training_voice_ticket", { _hash: await hashVoiceTicket(value) });
  if (error || !id) throw new Error("Voice connection expired. Start a new practice call.");
  const { data: attempt, error: attemptError } = await supabaseAdmin.from("training_roleplay_attempts").select("id,profile_id,day_id,practice_only").eq("id", id).single();
  const { data: stored, error: storedError } = await supabaseAdmin.from("training_voice_tickets").select("persona").eq("attempt_id", id).single();
  if (attemptError || storedError || !attempt || !stored) throw new Error("Practice session unavailable.");
  // Recheck account, onboarding and current quiz gates after claiming the single-use ticket.
  await assertRoleplayAccess(supabaseAdmin, attempt.profile_id, attempt.day_id, attempt.practice_only);
  const { error: liveError } = await supabaseAdmin.from("training_roleplay_attempts").update({ status: "live" }).eq("id", attempt.id).eq("status", "prepared");
  if (liveError) throw new Error("Couldn't start practice.");
  const persona = stored.persona as ProspectScenario & { learningGuidance?: unknown };
  return { ...attempt, scenario: persona, learningGuidance: typeof persona.learningGuidance === "string" ? persona.learningGuidance : "" };
}

export async function storeRoleplaySession(attemptId: string, update: { transcript?: RoleplayTranscript[]; sessionId?: string; runId?: string; seconds?: number; ended?: boolean; intentional?: boolean; error?: string }) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { error } = await supabaseAdmin.from("training_roleplay_attempts").update({
    ...(update.transcript ? { transcript: update.transcript } : {}),
    ...(update.sessionId ? { session_id: update.sessionId } : {}),
    ...(update.runId ? { run_id: update.runId } : {}),
    ...(update.seconds !== undefined ? { duration_seconds: update.seconds } : {}),
    ...(update.ended ? { ended_at: new Date().toISOString(), status: update.error ? "failed" : update.intentional ? "ended" : "interrupted" } : {}),
    ...(update.error ? { error: update.error } : update.ended && update.intentional ? { error: null } : {}),
  }).eq("id", attemptId).in("status", ["prepared", "live", "ended", "interrupted", "failed"]);
  if (error) throw new Error("Couldn't save the practice transcript.");
}