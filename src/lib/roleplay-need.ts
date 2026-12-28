import { z } from "zod";

/** After-call explanation shown when an Advanced prospect hung up because their need was never identified. */
const needFeedbackSchema = z.object({
  missed: z.boolean(),
  clientNeed: z.string().max(1200).default(""),
  wentWrong: z.array(z.string().max(600)).max(6).default([]),
  expected: z.array(z.string().max(600)).max(6).default([]),
});
export type NeedFeedback = z.infer<typeof needFeedbackSchema>;

export function parseNeedFeedback(value: unknown): NeedFeedback | null {
  const parsed = needFeedbackSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** Only Advanced prospects hang up over a missed need, and only a finished, saved call ("ready": its recording is stored) can be explained once. */
export function needsNeedCheck(attempt: { difficulty: string; status: string; mediaPath: string | null; feedback: unknown; transcriptRows: number; createdAt: string }, now = Date.now()) {
  // Older calls are left alone so opening the history never starts a backlog of checks.
  const recent = now - new Date(attempt.createdAt).getTime() < 7 * 24 * 3600 * 1000;
  return recent && attempt.difficulty === "advanced" && attempt.status === "ready" && !!attempt.mediaPath && attempt.feedback == null && attempt.transcriptRows >= 4;
}

export const roleplayNameSchema = z.string().trim().max(80);
