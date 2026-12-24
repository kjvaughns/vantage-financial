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
  it("stays guarded but interrupts only for actual poor handling after the opener", () => {
    expect(advanced).toMatch(/ADVANCED INTRO/);
    expect(advanced).toMatch(/interrupt the agent mid-sentence/);
    expect(advanced).toContain("do not interrupt the initial identification and reason for calling");
    expect(advanced).toContain("Do not deliberately disregard answers or rotate through unrelated complaints");
    expect(advanced).toMatch(/MUST budge/);
  });
  it("leaves Intermediate unchanged", () => {
    expect(intermediate).not.toMatch(/ADVANCED INTRO/);
  });
  it("warns on a materially weak intro and ends only after the next reply fails", () => {
    expect(advanced).toContain("give ONE quick in-character warning immediately");
    expect(advanced).toContain("If the next reply still does not fix the problem, use end_call");
    expect(advanced).toContain("If they recover with a clear, relevant answer, continue reluctantly");
    expect(advanced).toContain("never hang up on the first mistake");
  });
  it("requires real opening objections to be handled without punishing correct script use", () => {
    expect(advanced).toContain("not as a required quota");
    expect(advanced).toContain("Do not answer a Needs Analysis question while an opening concern remains unanswered");
    expect(advanced).toContain("Following the official script is not itself a mistake");
    expect(advanced).toContain("never stretch resistance solely to fill a reply count");
  });
  it("lets the agent finish the opener before real pushback", () => {
    expect(advanced).toContain('NATURAL OPENING: begin with only "Hello?"');
    expect(advanced).toContain("Let the agent finish identifying themselves and explaining why they called before raising real pushback");
    expect(advanced).toContain('ask "Yeah, who is this?"');
    expect(advanced).not.toContain("first 5-8 replies");
  });
  it("raises one relevant concern at a time rather than stacking accusations", () => {
    expect(advanced).toContain("Raise ONE relevant opening concern at a time, then listen to the answer");
    expect(advanced).toContain("Do not stack a new complaint onto an unanswered one");
    expect(advanced).toContain("without stacking a second objection on top");
    expect(advanced).not.toContain("repeat the objection harder or stack a second one on top");
  });
  it("saves price-promise concerns for an actual price discussion", () => {
    expect(advanced).toContain("A signature objection about a price promise belongs after the agent discusses price or makes that claim, not at pickup");
  });
  it("varies emotions by storyline and isolates the new intro rules to Advanced", () => {
    expect(advanced).toContain("irritated, genuinely confused, suspicious, rushed, dismissive or sarcastic");
    expect(advanced).toContain("Do not make every client angry");
    for (const difficulty of ["beginner", "intermediate"] as const) {
      expect(getProspectBehaviorInstructions(difficulty)).not.toContain("INTRO WARNING");
      expect(getProspectBehaviorInstructions(difficulty)).not.toContain("EARN THE INTRO");
    }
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
