import { describe, expect, it } from "vitest";
import { render } from "@react-email/render";
import { createElement } from "react";
import { template } from "./email-templates/agent-new-applicant";
import { interviewTextEmailUrl } from "./interview-text";
describe("personal applicant alert text shortcuts", () => {
  it("keeps the portal link and adds both authenticated text shortcuts", async () => {
    const html = await render(createElement(template.component, {
      applicantName: "Jay Lee", applicantUrl: "https://vantage-financial.net/portal/crm/test-id",
      bookingTextUrl: interviewTextEmailUrl("https://vantage-financial.net", "test-id", "booking"),
      sameDayTextUrl: interviewTextEmailUrl("https://vantage-financial.net", "test-id", "same_day"),
    }));
    expect(html).toContain("Text booking confirmation");
    expect(html).toContain("Text same-day confirmation");
    expect(html).toContain("Open in the portal");
    expect(html).toContain("/login?next=");
  });
  it("does not add shortcuts to an alert without interview links", async () => {
    const html = await render(createElement(template.component, { applicantName: "Jay", independent: true }));
    expect(html).not.toContain("Text booking confirmation");
    expect(html).not.toContain("Text same-day confirmation");
  });
});
