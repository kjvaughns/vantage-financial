import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const getLearningProfile = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const s = context.supabase;
    const owner = context.userId;
    const { learningCourses } = await import("./learning-profile.server");
    const [profile, courses, homework, approved, practice, quizzes, reviews, anchor] = await Promise.all([
      s.from("profiles").select("first_name,last_name,full_name").eq("id", owner).single(),
      learningCourses(s, owner),
      s.from("training_submissions").select("id", { count: "exact", head: true }).eq("profile_id", owner),
      s.from("training_progress").select("day_id", { count: "exact", head: true }).eq("profile_id", owner).not("approved_at", "is", null),
      s.from("training_roleplay_attempts").select("id", { count: "exact", head: true }).eq("profile_id", owner).not("session_id", "is", null),
      s.from("training_quiz_attempts").select("id", { count: "exact", head: true }).eq("profile_id", owner).eq("passed", true),
      s.from("call_reviews").select("id", { count: "exact", head: true }).eq("profile_id", owner).eq("status", "done"),
      s.from("training_days").select("id").eq("is_published", true).order("is_release", { ascending: false }).order("position").limit(1).maybeSingle(),
    ]);
    if ([profile, homework, approved, practice, quizzes, reviews, anchor].some(r => r.error)) throw new Error("Couldn't load your learning profile.");
    return { profile: profile.data, courses, homework: homework.count ?? 0, approved: approved.count ?? 0, practice: practice.count ?? 0, passedQuizzes: quizzes.count ?? 0, gradedCalls: reviews.count ?? 0, practiceDayId: anchor.data?.id ?? null };
  });

export const getLearningHistory = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ page: z.number().int().min(0), kind: z.enum(["homework", "quizzes", "calls"]) }).parse(raw))
  .handler(async ({ context, data }) => {
    const s = context.supabase;
    const from = data.page * 20;
    const to = from + 19;
    if (data.kind === "homework") {
      const result = await s.from("training_submissions").select("id,created_at,status,feedback,link_url,file_path,review_id,training_days(title,day_label)", { count: "exact" }).eq("profile_id", context.userId).order("created_at", { ascending: false }).order("id").range(from, to);
      if (result.error) throw new Error("Couldn't load homework history.");
      const ids = (result.data ?? []).map(r => r.review_id).filter((id): id is string => !!id);
      const urls = (result.data ?? []).filter(r => !r.review_id).map(r => r.link_url).filter((url): url is string => !!url);
      const [byId, byUrl] = await Promise.all([
        ids.length ? s.from("call_reviews").select("id,overall,status,media_url").eq("profile_id", context.userId).in("id", ids).limit(20) : { data: [], error: null },
        urls.length ? s.from("call_reviews").select("id,overall,status,media_url").eq("profile_id", context.userId).in("media_url", urls).order("created_at", { ascending: false }).limit(100) : { data: [], error: null },
      ]);
      if (byId.error || byUrl.error) throw new Error("Couldn't load homework scores.");
      const scores = [...byId.data ?? [], ...byUrl.data ?? []];
      const rows = await Promise.all((result.data ?? []).map(async r => {
        const review = scores.find(v => v.id === r.review_id || (!r.review_id && r.link_url && v.media_url === r.link_url)) ?? null;
        const signed = r.file_path && !review ? await s.storage.from("training-submissions").createSignedUrl(r.file_path, 3600) : { data: null, error: null };
        if (signed.error) throw new Error("Couldn't open a saved homework recording.");
        return { ...r, review_id: review?.id ?? r.review_id, call_reviews: review, recordingUrl: signed.data?.signedUrl ?? null };
      }));
      return { kind: "homework" as const, rows, count: result.count ?? 0 };
    }
    if (data.kind === "quizzes") {
      const result = await s.from("training_quiz_attempts").select("id,created_at,score,passed,training_days(title,day_label)", { count: "exact" }).eq("profile_id", context.userId).order("created_at", { ascending: false }).order("id").range(from, to);
      if (result.error) throw new Error("Couldn't load quiz history.");
      return { kind: "quizzes" as const, rows: result.data ?? [], count: result.count ?? 0 };
    }
    const result = await s.from("call_reviews").select("id,title,created_at,status,overall,summary,source", { count: "exact" }).eq("profile_id", context.userId).order("created_at", { ascending: false }).order("id").range(from, to);
    if (result.error) throw new Error("Couldn't load call history.");
    return { kind: "calls" as const, rows: result.data ?? [], count: result.count ?? 0 };
  });