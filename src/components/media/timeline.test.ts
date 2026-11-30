import { describe, expect, it } from "vitest";
import { recordingDuration } from "./timeline";

describe("recorded homework timeline", () => {
  it("uses saved length for WebM recordings without finite metadata", () => {
    expect(recordingDuration(Infinity, 1200)).toBe(1200);
    expect(recordingDuration(NaN, 1200)).toBe(1200);
  });
  it("uses transcript timestamps when saved duration is missing", () => {
    expect(recordingDuration(Infinity, 0, 90000)).toBe(90);
  });
  it("prefers the actual media duration when available", () => {
    expect(recordingDuration(125, 120, 130000)).toBe(125);
  });
});