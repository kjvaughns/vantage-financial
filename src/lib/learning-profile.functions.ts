import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const target = z.object({ profileId: z.string().uuid().optional() }).optional();

export const getLearningProfile = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => target.parse(raw))
  .handler(async ({ context, data }) => {
    const s = context.supabase;
    const { learningCourses, resolveLearningTarget } = await import("./learning-profile.server");
    const owner = await resolveLearningTarget(s, context.userId, data?.profileId);
    const [profile, courses, homework, approved, practice, quizzes, reviews, anchor] = await Promise.all([
      s.from("profiles").select("first_name,last_name,full_name,email,phone,avatar_url,state,resident_state,npn,licensed,is_active,created_at,recruiting_slug,parent_user_id,manager_id,teams(name)").eq("id", owner).single(),
      learningCourses(s, owner),
      s.from("training_submissions").select("id", { count: "exact", head: true }).eq("profile_id", owner),
      s.from("training_progress").select("day_id", { count: "exact", head: true }).eq("profile_id", owner).not("approved_at", "is", null),
      s.from("training_roleplay_attempts").select("id", { count: "exact", head: true }).eq("profile_id", owner).not("session_id", "is", null),
      s.from("training_quiz_attempts").select("id", { count: "exact", head: true }).eq("profile_id", owner).eq("passed", true),
      s.from("call_reviews").select("id", { count: "exact", head: true }).eq("profile_id", owner).eq("status", "done"),
      s.from("training_days").select("id").eq("is_published", true).order("is_release", { ascending: false }).order("position").limit(1).maybeSingle(),
    ]);
    if ([profile, homework, approved, practice, quizzes, reviews, anchor].some(r => r.error)) throw new Error("Couldn't load your learning profile.");
    const p = profile.data;
    if (!p) throw new Error("Profile not found.");
    const [names, roles, applicant] = owner === context.userId ? [null, null, null] : await Promise.all([
      s.rpc("profile_display_names", { _ids: [p.parent_user_id, p.manager_id].filter((id): id is string => !!id) }),
      s.rpc("get_primary_role", { _user_id: owner }),
      s.from("applicants").select("release_status,assigned_recruiter_id").eq("portal_profile_id", owner).order("created_at", { ascending: false }).limit(1).maybeSingle(),
    ]);
    const nameOf = (id: string | null) => names?.data?.find(n => n.id === id)?.name ?? null;
    const recruiterName = applicant?.data?.assigned_recruiter_id ? (await s.rpc("profile_display_names", { _ids: [applicant.data.assigned_recruiter_id] })).data?.[0]?.name ?? null : null;
    const team = owner === context.userId ? null : { upline: nameOf(p.parent_user_id ?? p.manager_id), recruiter: recruiterName, role: roles?.data ?? null, releaseStatus: applicant?.data?.release_status ?? null };
    return { profile: p, team, courses, homework: homework.count ?? 0, approved: approved.count ?? 0, practice: practice.count ?? 0, passedQuizzes: quizzes.count ?? 0, gradedCalls: reviews.count ?? 0, practiceDayId: anchor.data?.id ?? null };
  });

export const getLearningHistory = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((raw: unknown) => z.object({ page: z.number().int().min(0), kind: z.enum(["homework", "quizzes", "calls"]), profileId: z.string().uuid().optional() }).parse(raw))
  .handler(async ({ context, data }) => {
    const s = context.supabase;
    const { resolveLearningTarget } = await import("./learning-profile.server");
    const owner = await resolveLearningTarget(s, context.userId, data.profileId);
    const from = data.page * 20;
    const to = from + 19;
    if (data.kind === "homework") {
      const result = await s.from("training_submissions").select("id,created_at,status,feedback,link_url,file_path,review_id,training_days(title,day_label)", { count: "exact" }).eq("profile_id", owner).order("created_at", { ascending: false }).order("id").range(from, to);
      if (result.error) throw new Error("Couldn't load homework history.");
      const ids = (result.data ?? []).map(r => r.review_id).filter((id): id is string => !!id);
      const urls = (result.data ?? []).filter(r => !r.review_id).map(r => r.link_url).filter((url): url is string => !!url);
      const [byId, byUrl] = await Promise.all([
        ids.length ? s.from("call_reviews").select("id,overall,status,media_url,sale_outcome").eq("profile_id", owner).in("id", ids).limit(20) : { data: [], error: null },
        urls.length ? s.from("call_reviews").select("id,overall,status,media_url,sale_outcome").eq("profile_id", owner).in("media_url", urls).order("created_at", { ascending: false }).limit(100) : { data: [], error: null },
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
      const result = await s.from("training_quiz_attempts").select("id,created_at,score,passed,training_days(title,day_label)", { count: "exact" }).eq("profile_id", owner).order("created_at", { ascending: false }).order("id").range(from, to);
      if (result.error) throw new Error("Couldn't load quiz history.");
      return { kind: "quizzes" as const, rows: result.data ?? [], count: result.count ?? 0 };
    }
    const result = await s.from("call_reviews").select("id,title,created_at,status,overall,summary,source,sale_outcome", { count: "exact" }).eq("profile_id", owner).order("created_at", { ascending: false }).order("id").range(from, to);
    if (result.error) throw new Error("Couldn't load call history.");
    const reviews = result.data ?? [];
    const labels = reviews.length ? await s.from("training_roleplay_attempts").select("review_id,starred,custom_name").eq("profile_id", owner).in("review_id", reviews.map(r => r.id)).limit(20) : { data: [], error: null };
    if (labels.error) throw new Error("Couldn't load saved recording names and stars.");
    const byReview = new Map((labels.data ?? []).map(a => [a.review_id, a]));
    const rows = reviews.map(r => {
      const label = byReview.get(r.id);
      return { ...r, starred: label?.starred ?? false, custom_name: label?.custom_name ?? null };
    });
    return { kind: "calls" as const, rows, count: result.count ?? 0 };
  });