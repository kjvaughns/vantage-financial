import { expect, it } from "vitest";
import { SARAH, sarahSmsHref } from "./sarah-support";
it("opens Sarah's requested number with the applicant's name", () => {
  const href = sarahSmsHref("Ava");
  expect(href.startsWith("sms:+14697983518?&body=")).toBe(true);
  expect(decodeURIComponent(href.split("body=")[1])).toBe("Hey Sarah, it's Ava!");
  expect(SARAH.email).toBe("sarah@vantage-financial.net");
});

it("pre-types the course-purchased and not-yet texts for Sarah", async () => {
  const { sarahCourseSmsHref } = await import("./sarah-support");
  const body = (h: string) => decodeURIComponent(h.split("body=")[1]);
  expect(body(sarahCourseSmsHref("Ava", true))).toBe("Hi Sarah, it's Ava. I just purchased the pre-licensing course with code VANTAGE and I'm ready to get started!");
  expect(body(sarahCourseSmsHref("Ava", false))).toBe("Hi Sarah, it's Ava. I haven't purchased the pre-licensing course yet, but I plan to get it by ____.");
});
