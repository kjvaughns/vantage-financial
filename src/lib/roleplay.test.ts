import { describe, expect, it } from "vitest";
import { allowedRoleplayDifficulties, appendRoleplayTranscript, canSubmitRoleplay, homeworkDifficulty, roleplaySubmissionIssue, recordingExtension } from "./roleplay";

describe("Phase 2 practice rules", () => {
  const ready = { difficulty: "intermediate", status: "ready", reviewStatus: "done", submissionId: null };
  it("allows Intermediate or Advanced for Wednesday homework", () => {
    const required = homeworkDifficulty({ day_label: "Wednesday", slug: "day-3", is_release: false });
    expect(required).toBe("intermediate");
    expect(canSubmitRoleplay(ready, required)).toBe(true);
    expect(canSubmitRoleplay({ ...ready, difficulty: "advanced" }, required)).toBe(true);
    expect(allowedRoleplayDifficulties(required)).toEqual(["intermediate", "advanced"]);
    expect(canSubmitRoleplay({ ...ready, difficulty: "beginner" }, required)).toBe(false);
  });
  it("homework needs a score first, so a held short call must be scored before it can be submitted", () => {
    expect(canSubmitRoleplay({ ...ready, reviewStatus: "not_scored" }, "intermediate")).toBe(false);
    expect(roleplaySubmissionIssue({ ...ready, reviewStatus: "not_scored" }, "intermediate")).toContain("Score this call");
    expect(canSubmitRoleplay({ ...ready, reviewStatus: "done" }, "intermediate")).toBe(true);
  });
  it("requires Advanced for Thursday release calls", () => {
    const required = homeworkDifficulty({ day_label: "Thursday", slug: "release", is_release: true });
    expect(required).toBe("advanced");
    expect(canSubmitRoleplay(ready, required)).toBe(false);
    expect(canSubmitRoleplay({ ...ready, difficulty: "advanced" }, required)).toBe(true);
    expect(canSubmitRoleplay({ ...ready, difficulty: "beginner" }, required)).toBe(false);
    expect(allowedRoleplayDifficulties(required)).toEqual(["advanced"]);
    expect(homeworkDifficulty({ is_release: true })).toBe("advanced");
    expect(homeworkDifficulty({ slug: "wednesday" })).toBe("intermediate");
    expect(homeworkDifficulty({ day_label: "Thursday", is_release: false })).toBe("intermediate");
  });
  it("allows Beginner through Advanced for Monday homework", () => {
    const required = homeworkDifficulty({ day_label: "Monday" });
    expect(required).toBe("beginner");
    expect(homeworkDifficulty({ slug: "monday" })).toBe("beginner");
    expect(canSubmitRoleplay({ ...ready, difficulty: "beginner" }, required)).toBe(true);
    expect(canSubmitRoleplay(ready, required)).toBe(true);
    expect(canSubmitRoleplay({ ...ready, difficulty: "advanced" }, required)).toBe(true);
    expect(allowedRoleplayDifficulties(required)).toEqual(["beginner", "intermediate", "advanced"]);
  });
  it("allows Intermediate or Advanced for Tuesday homework", () => {
    const required = homeworkDifficulty({ day_label: "Tuesday" });
    expect(required).toBe("intermediate");
    expect(canSubmitRoleplay(ready, required)).toBe(true);
    expect(canSubmitRoleplay({ ...ready, difficulty: "beginner" }, required)).toBe(false);
    expect(canSubmitRoleplay({ ...ready, difficulty: "advanced" }, required)).toBe(true);
    expect(allowedRoleplayDifficulties(required)).toEqual(["intermediate", "advanced"]);
  });
  it("identifies each reason an attempt cannot be submitted", () => {
    expect(roleplaySubmissionIssue(ready, "intermediate")).toBeNull();
    for (const attempt of [{ ...ready, practiceOnly: true }, { ...ready, difficulty: "beginner" }, { ...ready, status: "interrupted" }, { ...ready, status: "live" }, { ...ready, reviewStatus: "failed" }, { ...ready, reviewStatus: "scoring" }, { ...ready, submissionId: "submitted" }]) {
      expect(roleplaySubmissionIssue(attempt)).not.toBeNull();
      expect(canSubmitRoleplay(attempt)).toBe(false);
    }
  });
  it("keeps Advanced on-demand calls separate from homework", () => {
    expect(canSubmitRoleplay({ ...ready, difficulty: "advanced", practiceOnly: true }, "advanced")).toBe(false);
  });
  it("uses Intermediate as the default minimum for official homework", () => { expect(canSubmitRoleplay(ready)).toBe(true); expect(canSubmitRoleplay({ ...ready, difficulty: "beginner" })).toBe(false); expect(canSubmitRoleplay({ ...ready, difficulty: "advanced" })).toBe(true); });
  it("rejects unknown difficulties instead of admitting them as harder choices", () => { expect(canSubmitRoleplay({ ...ready, difficulty: "expert" }, "beginner")).toBe(false); expect(allowedRoleplayDifficulties("unknown")).toEqual([]); });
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
import { canDiscardRoleplayAttempt } from "./roleplay";

describe("early call restart", () => {
  const base = { status: "live", reviewId: null, submissionId: null, ageSeconds: 30 };
  it("discards an unsaved call restarted early", () => expect(canDiscardRoleplayAttempt(base)).toBe(true));
  it("keeps calls that are scored, submitted or past the restart window", () => {
    expect(canDiscardRoleplayAttempt({ ...base, reviewId: "r" })).toBe(false);
    expect(canDiscardRoleplayAttempt({ ...base, submissionId: "s" })).toBe(false);
    expect(canDiscardRoleplayAttempt({ ...base, ageSeconds: 200 })).toBe(false);
  });
});
