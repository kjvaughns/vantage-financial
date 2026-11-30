import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { lessonCompletion } from "./learning-profile";

async function allRows<T>(page: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: unknown }>) {
  const rows: T[] = [];
  for (let from = 0; ; from += 500) {
    const result = await page(from, from + 499);
    if (result.error) throw new Error("Couldn't load course progress.");
    rows.push(...result.data ?? []);
    if ((result.data?.length ?? 0) < 500) return rows;
  }
}

export async function learningCourses(s: SupabaseClient<Database>, owner: string) {
  const enrollments = await allRows((from, to) => s.from("enrollments").select("id,course_id,completed_at,final_score,courses(id,title,slug)").eq("user_id", owner).order("id").range(from, to));
  if (!enrollments.length) return [];
  const courses = enrollments.map(e => e.course_id);
  const [modules, progress] = await Promise.all([
    allRows((from, to) => s.from("course_modules").select("id,course_id").in("course_id", courses).order("id").range(from, to)),
    allRows((from, to) => s.from("lesson_progress").select("lesson_id,enrollment_id,completed_at").in("enrollment_id", enrollments.map(e => e.id)).order("id").range(from, to)),
  ]);
  const lessons = modules.length ? await allRows((from, to) => s.from("course_lessons").select("id,module_id").in("module_id", modules.map(m => m.id)).eq("is_published", true).order("id").range(from, to)) : [];
  const moduleCourse = new Map(modules.map(m => [m.id, m.course_id]));
  return enrollments.map(e => ({ id: e.course_id, title: e.courses?.title ?? "Course", slug: e.courses?.slug ?? null,
    ...lessonCompletion(lessons.filter(l => moduleCourse.get(l.module_id) === e.course_id).map(l => l.id), progress.filter(p => p.enrollment_id === e.id && p.completed_at).map(p => p.lesson_id)), score: e.final_score, completedAt: e.completed_at }));
}
/** Resolve whose learning data to read: the caller, or a person the caller may view (upline, admin or training reviewer). */
export async function resolveLearningTarget(s: SupabaseClient<Database>, caller: string, requested?: string) {
  if (!requested || requested === caller) return caller;
  const [access, reviewer] = await Promise.all([
    s.rpc("can_access_user", { _viewer: caller, _target: requested }),
    s.rpc("is_training_reviewer", { _uid: caller }),
  ]);
  if (access.error || reviewer.error) throw new Error("Couldn't check access to this profile.");
  if (!access.data && !reviewer.data) throw new Error("You don't have access to this profile.");
  return requested;
}
