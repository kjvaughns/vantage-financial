import { describe, expect, it } from "vitest";
import { formatCallFeedback, splitCallFeedback } from "./call-feedback";

describe("post-call coaching", () => {
  it("keeps praise and corrections with both sides of a closed call", () => {
    const text = formatCallFeedback("You closed the call. Keep building on that.", [
      { point: "You confirmed the price before finishing.", agent_quote: "That is $50 a month.", client_quote: "Yes, $50 works.", next_time: "" },
    ], [
      { point: "You moved on while the client still had a question.", agent_quote: "Let us move on.", client_quote: "Will the price go up?", next_time: "Answer their question before moving on." },
    ], "AGENT: That is $50 a month. CLIENT: Yes, $50 works. CLIENT: Will the price go up? AGENT: Let us move on.");
    const sections = splitCallFeedback(text);
    expect(sections?.right[0]).toContain('You said: “That is $50 a month.”');
    expect(sections?.right[0]).toContain('The client said: “Yes, $50 works.”');
    expect(sections?.wrong[0]).toContain("Answer their question before moving on.");
    expect(sections?.intro).toContain("You closed the call");
  });
  it("does not display invented quotes", () => {
    const text = formatCallFeedback("A short call.", [{ point: "You checked the name.", agent_quote: "Is this Brenda?", client_quote: "I love this policy.", next_time: "" }], [], "AGENT: Is this Brenda?");
    expect(text).toContain("Is this Brenda?");
    expect(text).not.toContain("I love this policy");
  });
  it("does not invent a fault when there is no supported correction", () => {
    const sections = splitCallFeedback(formatCallFeedback("Good work.", [], [], "Hello."));
    expect(sections?.wrong).toEqual(["No clear mistake was found in the recorded sections. Keep using what worked."]);
  });
  it("leaves older reviews as paragraphs", () => {
    expect(splitCallFeedback("You stayed calm and finished the call.")).toBeNull();
  });
});