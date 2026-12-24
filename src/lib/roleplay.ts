import { z } from "zod";

export const roleplaySetupSchema = z.object({
  dayId: z.string().uuid(),
  leadType: z.enum(["veteran", "final_expense"]),
  difficulty: z.enum(["beginner", "intermediate", "advanced"]),
  practiceOnly: z.boolean().default(false),
  coverage: z.enum(["random", "with", "without"]).default("random"),
});
export type RoleplaySetup = Omit<z.infer<typeof roleplaySetupSchema>, "practiceOnly"> & { practiceOnly?: boolean };
export type RoleplayTranscript = { speaker: "Agent" | "Prospect"; text: string; start: number; end: number };
export const OFFICIAL_ROLEPLAY_DIFFICULTY = "intermediate";
export const ROLEPLAY_DIFFICULTIES = ["beginner", "intermediate", "advanced"] as const;
export function allowedRoleplayDifficulties(minimum: string) {
  const index = ROLEPLAY_DIFFICULTIES.findIndex(difficulty => difficulty === minimum);
  return index < 0 ? [] : ROLEPLAY_DIFFICULTIES.slice(index);
}
export function meetsHomeworkDifficulty(difficulty: string, minimum: string) {
  return allowedRoleplayDifficulties(minimum).some(allowed => allowed === difficulty);
}
export function homeworkDifficulty(day: { day_label?: string | null; slug?: string; is_release?: boolean }): "beginner" | "intermediate" | "advanced" {
  if (day.is_release) return "advanced";
  return /\bmonday\b/i.test(`${day.day_label ?? ""} ${day.slug ?? ""}`) ? "beginner" : OFFICIAL_ROLEPLAY_DIFFICULTY;
}
export const MAX_ROLEPLAY_BYTES = 100 * 1024 * 1024;

export function roleplaySubmissionIssue(attempt: { difficulty: string; status: string; reviewStatus: string | null; submissionId: string | null; practiceOnly?: boolean }, requiredDifficulty: string = OFFICIAL_ROLEPLAY_DIFFICULTY): string | null {
  if (attempt.submissionId) return "This recording has already been submitted.";
  if (attempt.practiceOnly) return "On-demand practice cannot count as homework. Start a recording inside this training day.";
  if (!meetsHomeworkDifficulty(attempt.difficulty, requiredDifficulty)) return `This day accepts ${allowedRoleplayDifficulties(requiredDifficulty).join(" or ")} difficulty; this recording is ${attempt.difficulty}. Start a new call at an allowed difficulty.`;
  if (attempt.status === "interrupted" || attempt.status === "failed") return "This call did not finish successfully. Complete a new call before submitting homework.";
  if (attempt.status !== "ready") return "Finish the call and save its recording before submitting.";
  if (attempt.reviewStatus === "not_scored") return "Calls under 5 minutes aren't scored automatically. Press Score this call, then submit once the score is ready.";
  if (attempt.reviewStatus === "failed") return "Call Coach analysis failed. Open the scorecard and retry analysis before submitting.";
  if (attempt.reviewStatus !== "done") return "Wait for Call Coach analysis to finish before submitting this recording.";
  return null;
}

export function canSubmitRoleplay(attempt: Parameters<typeof roleplaySubmissionIssue>[0], requiredDifficulty: string = OFFICIAL_ROLEPLAY_DIFFICULTY) {
  return roleplaySubmissionIssue(attempt, requiredDifficulty) === null;
}

export function recordingExtension(mime: string) {
  if (mime.startsWith("audio/webm") || mime.startsWith("video/webm")) return "webm";
  if (mime.startsWith("audio/mp4") || mime.startsWith("video/mp4")) return "mp4";
  throw new Error("Your browser couldn't create a supported recording.");
}

export function appendRoleplayTranscript(rows: RoleplayTranscript[], fragment: RoleplayTranscript) {
  if (!fragment.text) return rows;
  const previous = rows.at(-1);
  if (previous && previous.speaker === fragment.speaker && fragment.start <= previous.end + 1500) {
    return [...rows.slice(0, -1), { ...previous, text: previous.text + fragment.text, end: Math.max(previous.end, fragment.end) }];
  }
  return [...rows, fragment];
}
/** Seconds into a call during which the trainee may restart without keeping the attempt. */
export const RESTART_WINDOW_SECONDS = 45;

/** An attempt may be discarded only early in an unsaved, unsubmitted call. ageSeconds counts from preparation, so allow connection slack. */
export function canDiscardRoleplayAttempt(a: { status: string; reviewId: string | null; submissionId: string | null; ageSeconds: number }): boolean {
  return ["prepared", "live", "ended", "interrupted"].includes(a.status) && !a.reviewId && !a.submissionId && a.ageSeconds <= RESTART_WINDOW_SECONDS + 60;
}
