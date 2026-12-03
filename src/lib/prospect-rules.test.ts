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
import { getProspectBehaviorInstructions } from "./prospect-rules.server";

describe("Advanced prospect stays closable", () => {
  const advanced = getProspectBehaviorInstructions("advanced");
  it("no longer allows refusing SSN or banking forever", () => {
    expect(advanced).not.toMatch(/may refuse indefinitely|never obliged to agree|may continue refusing/i);
    expect(advanced).toMatch(/MUST budge/);
  });
  it("eases up only after Needs Analysis, not during", () => {
    expect(advanced).toMatch(/do NOT warm up during it/);
    expect(advanced).toMatch(/Only AFTER Needs Analysis is complete/);
  });
});

describe("Advanced intro pressure", () => {
  const advanced = getProspectBehaviorInstructions("advanced");
  const intermediate = getProspectBehaviorInstructions("intermediate");
  it("starts cold, interrupts and occasionally disregards the agent", () => {
    expect(advanced).toMatch(/ADVANCED INTRO/);
    expect(advanced).toMatch(/interrupt the agent mid-sentence/);
    expect(advanced).toMatch(/at most about one in four replies/);
    expect(advanced).toMatch(/MUST budge/);
  });
  it("leaves Intermediate unchanged", () => {
    expect(intermediate).not.toMatch(/ADVANCED INTRO/);
  });
});

describe("Prospect conversation realism", () => {
  const advanced = getProspectBehaviorInstructions("advanced");
  it("yields on Advanced after about two calm explanations tied to the beneficiary", () => {
    expect(advanced).toMatch(/RELUCTANT YIELD: once the agent has calmly explained about twice and tied it back to your beneficiary/);
    expect(advanced).toMatch(/accusing .* makes you dig in/);
  });
  it("offers known policy details instead of repeating I don't know", () => {
    for (const d of ["beginner", "intermediate", "advanced"] as const) expect(getProspectBehaviorInstructions(d)).toMatch(/BRIDGE LINES: .*never answer "I don't know" over and over/);
  });
  it("answers the intended question when a word is misheard", () => {
    expect(advanced).toMatch(/MISHEARINGS: .*answer the intended question and never comment on or repeat the misheard word/);
  });
  it("gives at most one trust cue, only after Needs Analysis", () => {
    expect(advanced).toMatch(/TRUST CUE: after Needs Analysis.*at most once per call/);
    expect(getProspectBehaviorInstructions("beginner")).not.toMatch(/TRUST CUE/);
  });
});
