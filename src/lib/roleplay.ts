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
export function homeworkDifficulty(day: { day_label?: string | null; slug?: string; is_release?: boolean }): "intermediate" | "advanced" {
  return day.is_release || /\b(wednesday|thursday)\b/i.test(`${day.day_label ?? ""} ${day.slug ?? ""}`) ? "advanced" : OFFICIAL_ROLEPLAY_DIFFICULTY;
}
export const MAX_ROLEPLAY_BYTES = 100 * 1024 * 1024;

export function canSubmitRoleplay(attempt: { difficulty: string; status: string; reviewStatus: string | null; submissionId: string | null; practiceOnly?: boolean }, requiredDifficulty: string = OFFICIAL_ROLEPLAY_DIFFICULTY) {
  return !attempt.practiceOnly && attempt.difficulty === requiredDifficulty && attempt.status === "ready" && attempt.reviewStatus === "done" && !attempt.submissionId;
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