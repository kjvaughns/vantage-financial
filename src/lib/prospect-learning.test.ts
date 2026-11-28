import { describe, expect, it } from "vitest";
import { cleanProspectLearning, learningMatchesSource, recordingLearningPreference, renderProspectLearning } from "./prospect-learning";

describe("Academy recordings train fictional client behavior", () => {
  it("defaults new recordings to opted in and preserves an explicit opt out", () => { expect(recordingLearningPreference.parse(undefined)).toBe(true); expect(recordingLearningPreference.parse(false)).toBe(false); });
  it("only uses completed transcripts matching the saved recording source", () => {
    const recording = { video_url: "https://example.com/new.mp4", file_path: null };
    const transcript = { source_url: recording.video_url, status: "completed", transcript_text: "Client hesitates before answering." };
    expect(learningMatchesSource(recording, transcript)).toBe(true);
    expect(learningMatchesSource(recording, { ...transcript, status: "processing" })).toBe(false);
    expect(learningMatchesSource(recording, { ...transcript, source_url: "https://example.com/old.mp4" })).toBe(false);
  });
  it("removes contact details and private numbers from learned patterns", () => {
    const guide = cleanProspectLearning({ reactions: ["Contact test@example.com or 555-123-4567"], objections: [], trust_building: [], conversational_style: [] });
    expect(guide.reactions[0]).not.toContain("test@example.com"); expect(guide.reactions[0]).not.toContain("555-123-4567");
  });
  it("deduplicates examples without replacing the fictional profile or becoming the presenter", () => {
    const guide = { reactions: ["Hesitates before discussing coverage"], objections: [], trust_building: [], conversational_style: [] };
    const prompt = renderProspectLearning([guide, guide]);
    expect(prompt.match(/Hesitates before discussing coverage/g)?.length).toBe(1);
    expect(prompt).toContain("never imitate the presenter");
    expect(renderProspectLearning([])).toBe("");
  });
  it("includes representative behavior from every recording instead of truncating later sources", () => {
    const lessons = Array.from({ length: 18 }, (_, i) => ({ reactions: [`Source ${i} direct answer`, `Source ${i} acknowledgment`, `Source ${i} extra`], objections: [], trust_building: [], conversational_style: [] }));
    const prompt = renderProspectLearning(lessons);
    for (let i = 0; i < 18; i++) {
      expect(prompt).toContain(`Source ${i} direct answer`);
      expect(prompt).toContain(`Source ${i} acknowledgment`);
      expect(prompt).not.toContain(`Source ${i} extra`);
    }
  });
});