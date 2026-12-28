import { describe, expect, it } from "vitest";
import { parseScoreResult } from "./coach.server";

function scorecard(saleOutcome: string, bankAcquired = false): string {
  return JSON.stringify({
    pillars: {},
    summary: "The call has ended.",
    sale_outcome: saleOutcome,
    bank_acquired: bankAcquired,
    advanced_intro: { outcome: "not_observed", agent_quote: "", client_quote: "" },
    did_right: [],
    did_wrong: [],
    quote_check: { quoted_monthly: "", solidified_monthly: "" },
    improvements: [],
    sections: [],
  });
}

describe("call sale outcome", () => {
  it("marks a clear client agreement as SALE", () => {
    const result = parseScoreResult(scorecard("sale"), { transcript: "", difficulty: "advanced" });
    expect(result.saleOutcome).toBe("sale");
  });

  it("marks a call without a clear client agreement as NO SALE", () => {
    const result = parseScoreResult(scorecard("no_sale"), { transcript: "", difficulty: "advanced" });
    expect(result.saleOutcome).toBe("no_sale");
  });

  it("marks a call as SALE when the bank was acquired, even if the client never said yes", () => {
    const result = parseScoreResult(scorecard("no_sale", true), { transcript: "", difficulty: "advanced" });
    expect(result.saleOutcome).toBe("sale");
  });

  it("keeps NO SALE when the bank was not acquired and the client did not agree", () => {
    const result = parseScoreResult(scorecard("no_sale", false), { transcript: "", difficulty: "advanced" });
    expect(result.saleOutcome).toBe("no_sale");
  });
});

import { buildScoreRequest as buildRequest, scriptsForCall } from "./coach.server";
describe("scripts used for a call", () => {
  const scripts = [
    { title: "VET SCRIPT", content: "vet opener", leadType: "veteran" },
    { title: "FEX SCRIPT", content: "fex opener", leadType: "final_expense" },
    { title: "Shared rebuttals", content: "shared lines", leadType: null },
  ];
  const base = { transcript: "", references: [], rubricNotes: {}, callType: "roleplay" };
  it("grades a Final Expense call against the Final Expense and shared scripts only", () => {
    expect(scriptsForCall(scripts, "final_expense").used.map((s) => s.title)).toEqual(["FEX SCRIPT", "Shared rebuttals"]);
    const { gold, call } = buildRequest({ ...base, scripts, leadType: "final_expense" });
    expect(gold).toContain("fex opener");
    expect(gold).not.toContain("vet opener");
    expect(call).toContain("Lead type: Final Expense");
  });
  it("grades a Veteran call against the Veteran scripts only", () => {
    const { gold } = buildRequest({ ...base, scripts, leadType: "veteran" });
    expect(gold).toContain("vet opener");
    expect(gold).not.toContain("fex opener");
  });
  it("sends every script, labelled, and asks the coach to pick when the lead type is unknown", () => {
    const { gold, call } = buildRequest({ ...base, scripts });
    expect(gold).toContain("### VET SCRIPT (for Veteran leads)");
    expect(gold).toContain("### FEX SCRIPT (for Final Expense leads)");
    expect(call).toContain("grade against that script only");
  });
});
