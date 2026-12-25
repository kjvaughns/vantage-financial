import { describe, expect, it } from "vitest";
import { communicationConsentSchema } from "./application-consent";

describe("Application communication consent", () => {
  it("accepts an unchecked optional consent box", () => {
    expect(communicationConsentSchema.parse(false)).toBe(false);
  });

  it("accepts explicit consent", () => {
    expect(communicationConsentSchema.parse(true)).toBe(true);
  });

  it("does not turn a missing answer into consent", () => {
    expect(() => communicationConsentSchema.parse(undefined)).toThrow();
  });
});
