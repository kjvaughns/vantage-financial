import { describe, expect, it } from "vitest";
import { homeworkModeLabel, isGoogleDriveRecordingLink, validateHomeworkRecording, validateHomeworkVersions } from "./training-homework";

describe("homework mode label", () => {
  it("names the mode a submitted recording was made in", () => {
    expect(homeworkModeLabel("beginner")).toBe("Beginner");
    expect(homeworkModeLabel("intermediate")).toBe("Intermediate");
    expect(homeworkModeLabel("advanced")).toBe("Advanced");
  });
  it("stays quiet when a submission has no recorded mode", () => {
    expect(homeworkModeLabel(null)).toBeNull();
    expect(homeworkModeLabel(undefined)).toBeNull();
    expect(homeworkModeLabel("  ")).toBeNull();
    expect(homeworkModeLabel("insured")).toBeNull();
  });
});

describe("two homework versions", () => {
  it("allows the first and second versions but rejects a third", () => {
    expect(() => validateHomeworkVersions([])).not.toThrow();
    expect(() => validateHomeworkVersions(["first"])).not.toThrow();
    expect(() => validateHomeworkVersions(["first", "second"])).toThrow("up to 2");
  });
  it("allows replacing either waiting version without removing the other", () => {
    expect(() => validateHomeworkVersions(["first", "second"], "first")).not.toThrow();
    expect(() => validateHomeworkVersions(["first", "second"], "second")).not.toThrow();
    expect(() => validateHomeworkVersions(["first", "second"], "reviewed")).toThrow("no longer waiting");
  });
});

describe("daily recording homework", () => {
  it("accepts Google Drive recording file shares", () => {
    expect(isGoogleDriveRecordingLink("https://drive.google.com/file/d/recording_123/view?usp=sharing")).toBe(true);
    expect(isGoogleDriveRecordingLink("https://drive.google.com/open?id=recording_123")).toBe(true);
    expect(() => validateHomeworkRecording(false, "https://drive.google.com/file/d/recording_123/view")).not.toThrow();
  });
  it("requires a recording link for daily homework", () => {
    expect(() => validateHomeworkRecording(false, null)).toThrow();
    expect(() => validateHomeworkRecording(false, "https://chatgpt.com/share/123")).toThrow();
  });
  it("rejects direct recording uploads", () => {
    expect(() => validateHomeworkRecording(false, null, "agent/recording.m4a")).toThrow();
  });
  it("rejects Drive folders and lookalike links", () => {
    for (const link of ["https://drive.google.com/drive/folders/123", "https://drive.google.com.evil.test/file/d/123/view", "http://drive.google.com/file/d/123/view"]) {
      expect(isGoogleDriveRecordingLink(link)).toBe(false);
    }
  });
  it("requires a Drive recording for release calls too", () => {
    expect(() => validateHomeworkRecording(true, null)).toThrow();
    expect(() => validateHomeworkRecording(true, "https://drive.google.com/file/d/abc123/view")).not.toThrow();
  });
});