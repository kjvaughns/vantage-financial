import { describe, expect, it } from "vitest";
import { appendRoleplayTranscript, canSubmitRoleplay, recordingExtension } from "./roleplay";

describe("Phase 2 practice rules", () => {
  const ready = { difficulty: "intermediate", status: "ready", reviewStatus: "done", submissionId: null };
  it("uses standardized intermediate difficulty for official homework", () => { expect(canSubmitRoleplay(ready)).toBe(true); expect(canSubmitRoleplay({ ...ready, difficulty: "beginner" })).toBe(false); expect(canSubmitRoleplay({ ...ready, difficulty: "advanced" })).toBe(false); });
  it("requires saved recording and completed analysis before selection", () => { expect(canSubmitRoleplay({ ...ready, status: "ended" })).toBe(false); expect(canSubmitRoleplay({ ...ready, reviewStatus: "scoring" })).toBe(false); });
  it("never submits the same attempt twice", () => { expect(canSubmitRoleplay({ ...ready, submissionId: "existing-submission" })).toBe(false); });
  it("keeps on-demand practice separate from official homework even at Intermediate difficulty", () => { expect(canSubmitRoleplay({ ...ready, practiceOnly: true })).toBe(false); expect(canSubmitRoleplay({ ...ready, practiceOnly: false })).toBe(true); });
  it("retains both speakers and exactly concatenates caption fragments", () => {
    let rows = appendRoleplayTranscript([], { speaker: "Agent", text: "Hello ", start: 0, end: 500 });
    rows = appendRoleplayTranscript(rows, { speaker: "Agent", text: "Robert", start: 500, end: 900 });
    rows = appendRoleplayTranscript(rows, { speaker: "Prospect", text: "Who's calling?", start: 1000, end: 1300 });
    expect(rows.map(r => [r.speaker, r.text])).toEqual([["Agent", "Hello Robert"], ["Prospect", "Who's calling?"]]);
  });
  it("accepts browser WebM and MP4 but rejects unsupported recordings", () => { expect(recordingExtension("audio/webm;codecs=opus")).toBe("webm"); expect(recordingExtension("audio/mp4")).toBe("mp4"); expect(() => recordingExtension("text/html")).toThrow(); });
});