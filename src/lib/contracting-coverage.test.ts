import { describe, expect, it } from "vitest";
import { computeCoverage, matchesCoverage } from "./contracting-coverage";

const contracts = [
  { profile_id: "a", carrier_id: "c1", status: "appointed", writing_number: "W1" },
  { profile_id: "a", carrier_id: "c2", status: "appointed", writing_number: "W2" },
  { profile_id: "b", carrier_id: "c1", status: "appointed", writing_number: null },
  { profile_id: "b", carrier_id: "c2", status: "pending", writing_number: null },
];

describe("computeCoverage", () => {
  const [a, b] = computeCoverage(["a", "b"], ["c1", "c2"], contracts, [{ profile_id: "b", stage: "submitted" }]);
  it("marks an agent appointed with every active carrier as fully contracted", () => {
    expect(a?.contracted).toBe(2);
    expect(matchesCoverage(a!, "full")).toBe(true);
    expect(matchesCoverage(a!, "missing")).toBe(false);
  });
  it("counts only appointed contracts toward coverage", () => {
    expect(b?.contracted).toBe(1);
    expect(matchesCoverage(b!, "missing")).toBe(true);
  });
  it("flags appointed contracts without a writing number", () => {
    expect(b?.missingWriting).toBe(1);
    expect(matchesCoverage(b!, "writing")).toBe(true);
    expect(matchesCoverage(a!, "writing")).toBe(false);
  });
  it("counts open requests as pending", () => {
    expect(matchesCoverage(b!, "pending")).toBe(true);
    expect(matchesCoverage(a!, "pending")).toBe(false);
  });
  it("keeps a terminated carrier on record without counting it as active coverage", () => {
    const terminated = contracts.map((c) => c.profile_id === "a" && c.carrier_id === "c2" ? { ...c, status: "terminated" } : c);
    const [after] = computeCoverage(["a"], ["c1", "c2"], terminated, []);
    expect(after?.contracted).toBe(1);
    expect(after?.carrierIds).toEqual(["c1"]);
    expect(terminated.find((c) => c.profile_id === "a" && c.carrier_id === "c2")?.writing_number).toBe("W2");
  });
});
