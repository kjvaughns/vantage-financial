import { describe, expect, it } from "vitest";
import { renderEmail } from "./render.server";

describe("unlicensed next-steps delivery", () => {
  const templates = [
    "application-unlicensed", "application-unlicensed-later", "overview-confirmation", "overview-reminder",
    "licensing-instructions", "licensing-reminder", "pre-licensing",
    "state-exam-scheduled", "state-exam-reminder", "licensing-next-steps",
    "licensing-checkin-course", "licensing-checkin-exam", "licensing-checkin-training",
  ];

  it.each(templates)("%s delivers an actionable /unlicensed link", async (template) => {
    const email = await renderEmail(template, { context: { first_name: "Ava" } });
    const links = Array.from(email.html.matchAll(/href="([^"]+)"/g), (match) => match[1]);
    expect(links).toContain("https://vantage-financial.net/unlicensed");
    expect(email.text).toContain("https://vantage-financial.net/unlicensed");
  });

  it("preserves the enrollment confirmation action alongside next steps", async () => {
    const url = "https://vantage-financial.net/course-confirmation/test-token";
    const email = await renderEmail("licensing-checkin-course", { context: { course_confirm_link: url } });
    const links = Array.from(email.html.matchAll(/href="([^"]+)"/g), (match) => match[1]);
    expect(links).toContain(url);
    expect(links).toContain("https://vantage-financial.net/unlicensed");
  });

  it("does not add unlicensed steps to licensed application emails", async () => {
    const email = await renderEmail("application-licensed");
    const links = Array.from(email.html.matchAll(/href="([^"]+)"/g), (match) => match[1]);
    expect(links).not.toContain("https://vantage-financial.net/unlicensed");
  });
});