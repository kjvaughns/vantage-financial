import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { assertCanManage } from "@/lib/academy/guard";
import { gradeTrainingQuiz, quizDefinitionSchema, quizQuestionSchema, type LearningNote, type PublicQuizQuestion } from "./training-learning";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const targetSchema = z.object({ targetType: z.enum(["day", "lesson"]), targetId: z.string().uuid() });
type Target = z.infer<typeof targetSchema>;

async function visibleTarget(client: SupabaseClient<Database>, target: Target) {
  if (target.targetType === "day") {
    const { data, error } = await client.from("training_days").select("id,is_release").eq("id", target.targetId).eq("is_published", true).maybeSingle();
    if (error || !data) throw new Error("This training day isn't available.");
    return;
  }
  const { data, error } = await client.from("course_lessons").select("id,course_modules!inner(courses!inner(status))").eq("id", target.targetId).eq("is_published", true).eq("course_modules.courses.status", "published").maybeSingle();
  if (error || !data) throw new Error("This lesson isn't available.");
}

export const getLearningState = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => targetSchema.parse(d)).handler(async ({ data, context }) => {
    await visibleTarget(context.supabase, data);
    const { data: state, error } = await context.supabase.from("academy_learning_state").select("notes,position_ms,completed_at").eq("profile_id", context.userId).eq("target_type", data.targetType).eq("target_id", data.targetId).maybeSingle();
    if (error) throw new Error("Couldn't load your notes.");
    return { notes: (state?.notes ?? []) as LearningNote[], positionMs: state?.position_ms ?? 0, completedAt: state?.completed_at ?? null };
  });

export const saveLearningProgress = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => targetSchema.extend({ positionMs: z.number().int().min(0).max(86400000), complete: z.boolean().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    await visibleTarget(context.supabase, data);
    const row = { profile_id: context.userId, target_type: data.targetType, target_id: data.targetId, position_ms: data.positionMs, updated_at: new Date().toISOString(), ...(data.complete ? { completed_at: new Date().toISOString() } : {}) };
    const { error } = await context.supabase.from("academy_learning_state").upsert(row, { onConflict: "profile_id,target_type,target_id", defaultToNull: false });
    if (error) throw new Error("Couldn't save lesson progress.");
    return { ok: true };
  });

export const saveLearningNote = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => targetSchema.extend({ note: z.object({ id: z.string().uuid(), ms: z.number().int().min(0).max(86400000), text: z.string().trim().min(1).max(3000) }), remove: z.boolean().default(false) }).parse(d))
  .handler(async ({ data, context }) => {
    await visibleTarget(context.supabase, data);
    const { data: state, error: readError } = await context.supabase.from("academy_learning_state").select("notes").eq("profile_id", context.userId).eq("target_type", data.targetType).eq("target_id", data.targetId).maybeSingle();
    if (readError) throw new Error("Couldn't load your notes.");
    const notes = ((state?.notes ?? []) as LearningNote[]).filter(n => n.id !== data.note.id);
    if (!data.remove) notes.push(data.note);
    if (notes.length > 200) throw new Error("This lesson already has 200 notes.");
    notes.sort((a, b) => a.ms - b.ms);
    const { error } = await context.supabase.from("academy_learning_state").upsert({ profile_id: context.userId, target_type: data.targetType, target_id: data.targetId, notes, updated_at: new Date().toISOString() }, { onConflict: "profile_id,target_type,target_id", defaultToNull: false });
    if (error) throw new Error("Couldn't save your note.");
    return { notes };
  });

export const getDayKnowledge = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ dayId: z.string().uuid() }).parse(d)).handler(async ({ data, context }) => {
    await visibleTarget(context.supabase, { targetType: "day", targetId: data.dayId });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: quiz, error } = await supabaseAdmin.from("training_day_quizzes").select("questions,revision,is_published").eq("day_id", data.dayId).maybeSingle();
    if (error) throw new Error("Couldn't load this knowledge check.");
    const questions: PublicQuizQuestion[] = quiz?.is_published ? z.array(quizQuestionSchema).parse(quiz.questions).map(({ id, question, options }) => ({ id, question, options })) : [];
    const { data: attempts, error: attemptError } = await context.supabase.from("training_quiz_attempts").select("id,score,passed,revision,created_at").eq("profile_id", context.userId).eq("day_id", data.dayId).order("created_at", { ascending: false }).limit(50);
    if (attemptError) throw new Error("Couldn't load quiz history.");
    const { data: pass, error: passError } = quiz ? await context.supabase.from("training_quiz_attempts").select("id").eq("profile_id", context.userId).eq("day_id", data.dayId).eq("revision", quiz.revision).eq("passed", true).limit(1).maybeSingle() : { data: null, error: null };
    if (passError) throw new Error("Couldn't check your quiz progress.");
    return { questions, revision: quiz?.revision ?? 0, required: questions.length > 0, passed: !!pass, attempts: attempts ?? [] };
  });

export const submitDayKnowledge = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ dayId: z.string().uuid(), revision: z.number().int(), questionIds: z.array(z.string()).max(10), answers: z.array(z.number().int()).max(10) }).parse(d))
  .handler(async ({ data, context }) => {
    await visibleTarget(context.supabase, { targetType: "day", targetId: data.dayId });
    const { data: applicant, error: accessError } = await context.supabase.from("applicants").select("onboarding_completed_at,training_unlocked_at").eq("portal_profile_id", context.userId).order("created_at", { ascending: false }).limit(1).maybeSingle();
    if (accessError) throw new Error("Couldn't check training access.");
    if (applicant && !applicant.onboarding_completed_at && !applicant.training_unlocked_at) throw new Error("Complete onboarding before taking daily quizzes.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: quiz, error } = await supabaseAdmin.from("training_day_quizzes").select("questions,revision,is_published").eq("day_id", data.dayId).maybeSingle();
    if (error || !quiz?.is_published) throw new Error("This quiz isn't available.");
    const questions = z.array(quizQuestionSchema).parse(quiz.questions);
    if (data.revision !== quiz.revision || JSON.stringify(data.questionIds) !== JSON.stringify(questions.map(q => q.id))) throw new Error("This quiz changed. Reload and try again.");
    const result = gradeTrainingQuiz(questions, data.answers);
    const { error: saveError } = await supabaseAdmin.from("training_quiz_attempts").insert({ profile_id: context.userId, day_id: data.dayId, revision: quiz.revision, ...result });
    if (saveError) throw new Error("Couldn't save your quiz attempt.");
    return result;
  });

export const getQuizEditor = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ dayId: z.string().uuid() }).parse(d)).handler(async ({ data, context }) => {
    await assertCanManage(context.supabase, context.userId);
    const { data: quiz, error } = await context.supabase.from("training_day_quizzes").select("questions,is_published").eq("day_id", data.dayId).maybeSingle();
    if (error) throw new Error("Couldn't load quiz settings.");
    return { questions: z.array(quizQuestionSchema).parse(quiz?.questions ?? []), published: quiz?.is_published ?? false };
  });

export const saveQuizEditor = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => quizDefinitionSchema.parse(d)).handler(async ({ data, context }) => {
    await assertCanManage(context.supabase, context.userId);
    const { error } = await context.supabase.rpc("save_training_day_quiz", { _day_id: data.dayId, _questions: data.questions, _published: data.published });
    if (error) throw new Error("Couldn't save this quiz.");
    return { ok: true };
  });

export const getTrainingHubContent = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = context.supabase;
    const [courseResult, resourcesResult, recordingResult] = await Promise.all([
      sb.from("courses").select("id,slug,title").eq("slug", "vantage-onboarding-course").eq("status", "published").maybeSingle(),
      sb.from("library_resources").select("id,slug,title,description,type").eq("status", "published").order("position").limit(100),
      sb.from("recordings").select("id,slug,title,duration").eq("status", "published").eq("is_published", true).order("position").limit(30),
    ]);
    if (courseResult.error || resourcesResult.error || recordingResult.error) throw new Error("Couldn't load Academy content.");
    const course = courseResult.data;
    let prerequisites: { id: string; title: string; completed: boolean }[] = [];
    if (course) {
      const { data: modules, error: moduleError } = await sb.from("course_modules").select("id").eq("course_id", course.id).order("position").limit(100);
      if (moduleError) throw new Error("Couldn't load preparation lessons.");
      const ids = (modules ?? []).map(m => m.id);
      const { data: lessons, error: lessonError } = ids.length ? await sb.from("course_lessons").select("id,title,position").in("module_id", ids).eq("is_published", true).in("kind", ["video", "audio"]).order("position").limit(3) : { data: [], error: null };
      const { data: enrollment, error: enrollmentError } = await sb.from("enrollments").select("id").eq("course_id", course.id).eq("user_id", context.userId).maybeSingle();
      const { data: progress, error: progressError } = enrollment ? await sb.from("lesson_progress").select("lesson_id,completed_at").eq("enrollment_id", enrollment.id).order("lesson_id").limit(100) : { data: [], error: null };
      if (lessonError || enrollmentError || progressError) throw new Error("Couldn't load preparation progress.");
      const done = new Set((progress ?? []).filter(p => p.completed_at).map(p => p.lesson_id));
      prerequisites = (lessons ?? []).map(l => ({ id: l.id, title: l.title, completed: done.has(l.id) }));
    }
    return { course, prerequisites, resources: resourcesResult.data ?? [], recordings: recordingResult.data ?? [] };
  });