import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("applicant list hiring status projection", () => {
  it("reads the saved recruiting status so independent hires retain their selected stage", () => {
    const source = readFileSync(new URL("./portal.functions.ts", import.meta.url), "utf8");
    const listHandler = source.split("export const listApplicants =")[1];
    const projection = listHandler?.match(/\.select\(\s*"([^"]+)"/)?.[1];
    expect(projection?.split(", ")).toContain("recruiting_status");
  });
});