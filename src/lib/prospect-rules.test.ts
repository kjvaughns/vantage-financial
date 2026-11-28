import { describe, expect, it } from "vitest";
import { createRoleplayEndDetector, isExplicitRoleplayEnd } from "./prospect-rules.server";

describe("Explicit spoken roleplay ending", () => {
  it("ends only on the caller's explicit END ROLEPLAY command", () => {
    expect(isExplicitRoleplayEnd("END ROLEPLAY")).toBe(true);
    expect(isExplicitRoleplayEnd("End roleplay.")).toBe(true);
    expect(isExplicitRoleplayEnd(" end role play! ")).toBe(true);
    expect(isExplicitRoleplayEnd("End role-play")).toBe(true);
  });
  it("does not mistake acknowledgments, quoted instructions or application agreement for ending", () => {
    for (const text of ["yes", "okay", "alright", "sure", "Ready to move forward", "Don't end roleplay", "Say END ROLEPLAY when you are done", "I will end roleplay later"]) expect(isExplicitRoleplayEnd(text)).toBe(false);
  });
  it("accepts a split spoken command with a role/roll recognition error within five seconds", () => {
    const detect = createRoleplayEndDetector();
    expect(detect("End roll.", 1000)).toBe(false);
    expect(detect("Role play.", 4000)).toBe(true);
    expect(isExplicitRoleplayEnd("End roll play.")).toBe(true);
  });
  it("rejects an unrelated or expired continuation rather than ending on a keyword", () => {
    const detect = createRoleplayEndDetector();
    expect(detect("End roll.", 1000)).toBe(false);
    expect(detect("Role play.", 6001)).toBe(false);
    expect(detect("End", 7000)).toBe(false);
    expect(detect("okay", 8000)).toBe(false);
    expect(detect("Role play.", 9000)).toBe(false);
  });
});