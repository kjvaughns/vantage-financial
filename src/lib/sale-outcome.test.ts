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
