import { describe, expect, it, vi } from "vitest";
import { applyAdvancedIntroCheck } from "./advanced-intro";
import { normalizePillars, overallScore } from "./coach-scoring";

const transcript = 'Agent: You filled out a form. Client: I still do not know who you are.';
const assessment = (outcome: string) => ({ outcome, agent_quote: "You filled out a form.", client_quote: "I still do not know who you are." });
const pillars = () => normalizePillars({ intro: { score: 9 }, close: { score: 10 } });

describe("Strict Advanced intro scores", () => {
  it("caps an intro that loses the client after poor handling, without scoring absent sections", () => {
    const p = normalizePillars({ intro: { score: 9, status: "partial" }, needs_analysis: { status: "not_attempted" } });
    const result = applyAdvancedIntroCheck(p, "advanced", assessment("hung_up"), transcript);
    expect(result.intro.score).toBe(3);
    expect(result.needs_analysis.score).toBeNull();
    expect(overallScore(result)).toBeLessThan(overallScore(p));
  });
  it("a later close does not erase an unanswered opening objection", () => {
    const result = applyAdvancedIntroCheck(pillars(), "advanced", assessment("unresolved"), transcript);
    expect(result.intro.score).toBe(5);
    expect(result.close.score).toBe(10);
    expect(result.intro.to_fix).toContain("The client said:");
  });
  it("recognizes recovery without treating the intro as flawless", () => {
    expect(applyAdvancedIntroCheck(pillars(), "advanced", assessment("recovered"), transcript).intro.score).toBe(7);
  });
  it("preserves a well-handled intro even with an irritated client or later Social hangup", () => {
    const p = pillars();
    expect(applyAdvancedIntroCheck(p, "advanced", assessment("clean"), transcript)).toBe(p);
  });
  it("does not raise an already lower score", () => {
    const p = normalizePillars({ intro: { score: 2 } });
    expect(applyAdvancedIntroCheck(p, "advanced", assessment("recovered"), transcript).intro.score).toBe(2);
  });
  it.each(["beginner", "intermediate", null])("does not change %s grading", difficulty => {
    const p = pillars();
    expect(applyAdvancedIntroCheck(p, difficulty, assessment("hung_up"), transcript)).toBe(p);
  });
  it("does not grade an intro missing from the recording", () => {
    const p = normalizePillars({ intro: { status: "not_attempted" } });
    expect(applyAdvancedIntroCheck(p, "advanced", assessment("hung_up"), transcript).intro.score).toBeNull();
    const graded = pillars();
    expect(applyAdvancedIntroCheck(graded, "advanced", assessment("not_observed"), transcript)).toBe(graded);
  });
  it("rejects invented or missing evidence instead of applying a deduction", () => {
    const p = pillars();
    expect(applyAdvancedIntroCheck(p, "advanced", { ...assessment("hung_up"), client_quote: "I'm hanging up." }, transcript)).toBe(p);
    expect(applyAdvancedIntroCheck(p, "advanced", { ...assessment("unresolved"), agent_quote: "" }, transcript)).toBe(p);
  });
});

const gateway = vi.hoisted(() => ({ generateResponse: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => ({ ...gateway, GatewayError: class extends Error {} }));

describe("Scoring integration", () => {
  it("uses stored Advanced difficulty and applies the intro check before returning the score", async () => {
    vi.stubEnv("LOVABLE_API_KEY", "unit-test-only");
    gateway.generateResponse.mockResolvedValue({ output: [{ type: "message", content: [{ type: "output_text", text: JSON.stringify({ pillars: pillars(), advanced_intro: assessment("unresolved"), summary: "You closed, but skipped a concern.", did_right: [], did_wrong: [], improvements: [], sections: [], quote_check: {} }) }] }] });
    try {
      const { scoreCall } = await import("./coach.server");
      const input = { transcript, scripts: [], references: [], rubricNotes: {}, callType: "veteran" };
      const advanced = await scoreCall({ ...input, difficulty: "advanced" });
      expect(advanced.pillars.intro.score).toBe(5);
      const request = gateway.generateResponse.mock.calls.at(-1)?.[0];
      const callText = (r: any) => r.input[0].content[1].text as string;
      expect(callText(request)).toContain("ADVANCED INTRO GRADING");
      expect(request.text.format.schema.required).toContain("advanced_intro");
      const beginner = await scoreCall({ ...input, difficulty: "beginner" });
      expect(beginner.pillars.intro.score).toBe(9);
      const later = gateway.generateResponse.mock.calls.at(-1)?.[0];
      expect(callText(later)).not.toContain("ADVANCED INTRO GRADING");
      expect(later.input[0].content[0]).toEqual(request.input[0].content[0]);
      // The shared rules and answer format are identical for every call so the model can reuse them.
      expect(gateway.generateResponse.mock.calls.at(-1)?.[0].instructions).toBe(request.instructions);
      expect(gateway.generateResponse.mock.calls.at(-1)?.[0].text.format.schema).toEqual(request.text.format.schema);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});