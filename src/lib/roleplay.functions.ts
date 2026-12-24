import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { needsNeedCheck, parseNeedFeedback, roleplayNameSchema, type NeedFeedback } from "./roleplay-need";
import type { ProspectScenario } from "./roleplay-scenario.server";
import { MAX_ROLEPLAY_BYTES, canDiscardRoleplayAttempt, recordingExtension, roleplaySetupSchema, type RoleplayTranscript } from "./roleplay";

export const prepareVoicePractice = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => roleplaySetupSchema.parse(d)).handler(async ({ data, context }) => {
    const { prepareRoleplay } = await import("./roleplay-access.server");
    return prepareRoleplay(context.supabase, context.userId, data);
  });

export const finishVoicePractice = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ attemptId: z.string().uuid(), mime: z.string().max(100) }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: attempt, error } = await context.supabase.from("training_roleplay_attempts").select("id,status,day_id,profile_id,session_id,review_id").eq("id", data.attemptId).eq("profile_id", context.userId).maybeSingle();
    if (error || !attempt) throw new Error("Practice attempt unavailable.");
    if (attempt.review_id) return { reviewId: attempt.review_id };
    if (!attempt.session_id || !["ended", "interrupted"].includes(attempt.status)) throw new Error("The call is still closing. Try saving again in a moment.");
    const path = `${context.userId}/${attempt.id}.${recordingExtension(data.mime)}`;
    const { data: files, error: fileError } = await context.supabase.storage.from("call-recordings").list(context.userId, { search: `${attempt.id}.`, limit: 10 });
    const file = files?.find(f => `${context.userId}/${f.name}` === path);
    if (fileError || !file || Number(file.metadata?.["size"] ?? 0) < 1 || Number(file.metadata?.["size"] ?? 0) > MAX_ROLEPLAY_BYTES) throw new Error("The recording hasn't been saved yet.");
    if (attempt.status === "interrupted") {
      const { readRoleplayHistory, prospectEndedCall, historyTranscript } = await import("./roleplay-history.server");
      let history;
      try { history = await readRoleplayHistory(attempt.session_id); }
      catch { throw new Error("The call is still closing. Try saving again in a moment."); }
      if (prospectEndedCall(history)) {
        const { storeRoleplaySession } = await import("./roleplay-access.server");
        const transcript = historyTranscript(history);
        await storeRoleplaySession(attempt.id, { ended: true, intentional: true, ...(transcript.length ? { transcript } : {}), ...(history.metadata?.call_duration_secs ? { seconds: history.metadata.call_duration_secs } : {}) });
      } else if (history.status !== "done" && history.status !== "failed") {
        throw new Error("The call is still closing. Try saving again in a moment.");
      }
    }
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: reviewId, error: finalizeError } = await supabaseAdmin.rpc("finalize_training_roleplay", { _attempt: attempt.id, _profile: context.userId, _path: path });
    if (finalizeError) throw new Error("Couldn't finish saving this attempt.");
    if (reviewId) {
      // Short calls keep their recording and transcript but wait for "Score this call", so quick drills don't use AI credits.
      const { data: saved, error: savedError } = await context.supabase.from("training_roleplay_attempts").select("duration_seconds").eq("id", attempt.id).maybeSingle();
      const { autoScoresPractice, NOT_SCORED } = await import("./coach-scoring");
      if (!savedError && saved && !autoScoresPractice(saved.duration_seconds)) {
        const { error: holdError } = await supabaseAdmin.from("call_reviews").update({ status: NOT_SCORED }).eq("id", reviewId).eq("status", "queued");
        if (holdError) console.error("[roleplay] couldn't hold short call from scoring", holdError.message);
      }
    }
    return { reviewId };
  });

export const listVoicePractice = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ dayId: z.string().uuid().optional(), practiceOnly: z.boolean().optional(), page: z.number().int().min(0).default(0), profileId: z.string().uuid().optional(), starredOnly: z.boolean().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { resolveLearningTarget } = await import("./learning-profile.server");
    const owner = await resolveLearningTarget(context.supabase, context.userId, data.profileId);
    let query = context.supabase.from("training_roleplay_attempts").select("id,status,lead_type,difficulty,coverage,duration_seconds,created_at,ended_at,error,media_path,transcript,review_id,submission_id,practice_only,starred,custom_name,need_feedback").eq("profile_id", owner);
    if (data.dayId) query = query.eq("day_id", data.dayId);
    if (data.practiceOnly !== undefined) query = query.eq("practice_only", data.practiceOnly);
    if (data.starredOnly) query = query.eq("starred", true);
    const { data: attempts, error } = await query.order("created_at", { ascending: false }).order("id").range(data.page * 20, data.page * 20 + 19);
    if (error) throw new Error("Couldn't load your practice history.");
    const ids = (attempts ?? []).map(a => a.review_id).filter((id): id is string => !!id);
    const { data: reviews, error: reviewError } = ids.length ? await context.supabase.from("call_reviews").select("id,status,overall,summary,transcript,transcript_text,sale_outcome").in("id", ids) : { data: [], error: null };
    if (reviewError) throw new Error("Couldn't load practice scores.");
    return Promise.all((attempts ?? []).map(async a => {
      const review = reviews?.find(r => r.id === a.review_id) ?? null;
      const { data: signed, error: signedError } = a.media_path ? await context.supabase.storage.from("call-recordings").createSignedUrl(a.media_path, 3600) : { data: null, error: null };
      if (signedError) throw new Error("Couldn't open a saved recording.");
      const { need_feedback, ...rest } = a;
      const transcript = a.transcript as RoleplayTranscript[];
      const needFeedback = parseNeedFeedback(need_feedback);
      // Only the caller's own calls are checked; the check never runs twice for one call.
      const needCheckPending = owner === context.userId && needsNeedCheck({ difficulty: a.difficulty, status: a.status, mediaPath: a.media_path, feedback: need_feedback, transcriptRows: transcript.length, createdAt: a.created_at });
      return { ...rest, transcript, recordingUrl: signed?.signedUrl ?? null, review, needFeedback: needFeedback?.missed ? needFeedback : null, needCheckPending };
    }));
  });
/** Star or rename the caller's own recording; nothing else about the attempt can change here. */
export const labelVoicePractice = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ attemptId: z.string().uuid(), starred: z.boolean().optional(), name: roleplayNameSchema.optional() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: attempt, error } = await context.supabase.from("training_roleplay_attempts").select("id").eq("id", data.attemptId).eq("profile_id", context.userId).maybeSingle();
    if (error || !attempt) throw new Error("Practice attempt unavailable.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: saveError } = await supabaseAdmin.from("training_roleplay_attempts").update({
      ...(data.starred !== undefined ? { starred: data.starred } : {}),
      ...(data.name !== undefined ? { custom_name: data.name || null } : {}),
    }).eq("id", attempt.id).eq("profile_id", context.userId);
    if (saveError) throw new Error("Couldn't update this recording.");
    return { ok: true };
  });

/** After an Advanced call, explains a hangup caused by a missed need. Runs once per call and stores the outcome. */
export const explainVoicePracticeNeed = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ attemptId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: attempt, error } = await context.supabase.from("training_roleplay_attempts").select("id,difficulty,status,media_path,transcript,need_feedback,created_at").eq("id", data.attemptId).eq("profile_id", context.userId).maybeSingle();
    if (error || !attempt) throw new Error("Practice attempt unavailable.");
    const transcript = attempt.transcript as RoleplayTranscript[];
    if (!needsNeedCheck({ difficulty: attempt.difficulty, status: attempt.status, mediaPath: attempt.media_path, feedback: attempt.need_feedback, transcriptRows: transcript.length, createdAt: attempt.created_at })) return { ok: true };
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: ticket, error: ticketError } = await supabaseAdmin.from("training_voice_tickets").select("persona").eq("attempt_id", attempt.id).maybeSingle();
    if (ticketError) throw new Error("Couldn't prepare the call explanation.");
    let feedback: NeedFeedback = { missed: false, clientNeed: "", wentWrong: [], expected: [] };
    if (ticket?.persona) {
      const { explainMissedNeed } = await import("./roleplay-need.server");
      try { feedback = await explainMissedNeed(ticket.persona as unknown as ProspectScenario, transcript); }
      catch (e) { console.error("Missed-need explanation failed", e instanceof Error ? e.message : e); throw new Error("Couldn't prepare the call explanation."); }
    }
    const { error: saveError } = await supabaseAdmin.from("training_roleplay_attempts").update({ need_feedback: feedback }).eq("id", attempt.id).eq("profile_id", context.userId).is("need_feedback", null);
    if (saveError) throw new Error("Couldn't save the call explanation.");
    return { ok: true };
  });

/** Early restart: removes the caller's own just-started attempt so it never appears in history or counts toward anything. */
export const discardVoicePractice = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ attemptId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: attempt, error } = await context.supabase.from("training_roleplay_attempts").select("id,status,review_id,submission_id,created_at").eq("id", data.attemptId).eq("profile_id", context.userId).maybeSingle();
    if (error || !attempt) throw new Error("Practice attempt unavailable.");
    const ageSeconds = (Date.now() - new Date(attempt.created_at).getTime()) / 1000;
    if (!canDiscardRoleplayAttempt({ status: attempt.status, reviewId: attempt.review_id, submissionId: attempt.submission_id, ageSeconds })) throw new Error("This call can no longer be restarted without saving.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error: delError } = await supabaseAdmin.from("training_roleplay_attempts").delete().eq("id", attempt.id).eq("profile_id", context.userId).is("review_id", null).is("submission_id", null);
    if (delError) throw new Error("Couldn't restart the call.");
    return { ok: true };
  });

/** Difficulties this training day accepts for homework, derived from the stored day exactly as preparation and submission do. */
export const getHomeworkDifficulties = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ dayId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: day, error } = await context.supabase.from("training_days").select("day_label,slug,is_release").eq("id", data.dayId).maybeSingle();
    if (error || !day) throw new Error("Training day unavailable.");
    const { allowedRoleplayDifficulties, homeworkDifficulty } = await import("./roleplay");
    return { allowed: [...allowedRoleplayDifficulties(homeworkDifficulty(day))] };
  });
