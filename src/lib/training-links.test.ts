import { describe, expect, it } from "vitest";
import { trainingLinksSchema } from "./training-links";

describe("training reference links", () => {
  it("accepts document links and allows removal", () => {
    expect(trainingLinksSchema.parse({ script: " https://docs.google.com/document/d/practice ", objections: "" })).toEqual({ script: "https://docs.google.com/document/d/practice", objections: "" });
  });
  it("rejects executable or incomplete links", () => {
    for (const script of ["javascript:alert(1)", "data:text/html,test", "docs.google.com"]) {
      expect(trainingLinksSchema.safeParse({ script, objections: "" }).success).toBe(false);
    }
  });
});