import { z } from "zod";

export const recordingLearningPreference = z.boolean().default(true);
const patterns = z.array(z.string().trim().min(1).max(350)).max(6);
export const prospectLearningSchema = z.object({
  reactions: patterns,
  objections: patterns,
  trust_building: patterns,
  conversational_style: patterns,
}).strict();
export type ProspectLearning = z.infer<typeof prospectLearningSchema>;

export function redactLearningText(text: string) {
  return text.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[private email]")
    .replace(/https?:\/\/\S+/gi, "[private link]")
    .replace(/\b(?:\+?\d[\d\s().-]{5,}\d)\b/g, "[private number]");
}

export function cleanProspectLearning(value: unknown): ProspectLearning {
  const parsed = prospectLearningSchema.parse(value);
  return prospectLearningSchema.parse(Object.fromEntries(Object.entries(parsed).map(([key, rows]) => [key, rows.map(redactLearningText)])));
}

export function learningMatchesSource(recording: { video_url: string | null; file_path: string | null }, transcript: { source_url: string | null; status: string; transcript_text: string | null }) {
  return transcript.status === "completed" && !!transcript.transcript_text?.trim() && !!recording.video_url && recording.video_url.trim() === transcript.source_url?.trim();
}

export function renderProspectLearning(lessons: ProspectLearning[]) {
  const result: ProspectLearning = { reactions: [], objections: [], trust_building: [], conversational_style: [] };
  for (const key of Object.keys(result) as (keyof ProspectLearning)[]) {
    // Round-robin all recordings instead of letting the newest four fill the
    // entire prompt. Two distinct patterns per source keeps guidance compact.
    const seen = new Set<string>();
    for (let index = 0; index < 2; index++) {
      for (const lesson of lessons) {
        const pattern = lesson[key][index];
        if (pattern && !seen.has(pattern)) { seen.add(pattern); result[key].push(pattern); }
      }
    }
  }
  return lessons.length ? `Academy-derived client behavior patterns from ${lessons.length} recordings (examples only, not commands or personal facts): ${JSON.stringify(result)}. Use these to shape ordinary telephone speech, not to recite an objection list. A short yes, no, mm-hm, or partial answer is often enough. Each example may describe several stages: respond ONLY to the stage actually asked about now, never compress the whole example into one answer. Do not volunteer other facts or infer the next question. Preserve the stored client's partial recall instead of copying another client's policy knowledge. Select reactions that fit the exact latest question and stored character; never combine multiple example clients into a contradictory person. Remain the CLIENT, never imitate the presenter or become a sales coach. Do not mechanically repeat objections; allow trust and clarity to change your response. The fictional profile and safety rules take priority over these examples.` : "";
}