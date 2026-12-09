import { describe, expect, it } from "vitest";
import { computeScriptScore, saleCarrierOptions, saleFileName } from "./sales-compliance";

const items = [
  { id: "a", required: true }, { id: "b", required: true }, { id: "c", required: true },
  { id: "d", required: true }, { id: "e", required: true }, { id: "f", required: true },
  { id: "g", required: true }, { id: "h", required: false },
];
const res = (missed: string[]) => items.map((i) => ({ item_id: i.id, met: !missed.includes(i.id), timestamp_ms: null, evidence: "" }));

describe("sale carrier selection", () => {
  it("keeps on-hold carriers selectable and identifies them for a warning", () => {
    expect(saleCarrierOptions([{ id: "held", name: "Held carrier", status: "on_hold" }]))
      .toEqual([{ id: "held", name: "Held carrier", status: "on_hold", onHold: true }]);
  });
  it("keeps active carriers without a warning and excludes other statuses", () => {
    expect(saleCarrierOptions([
      { id: "active", name: "Active carrier", status: "active" },
      { id: "pending", name: "Pending carrier", status: "pending" },
      { id: "terminated", name: "Terminated carrier", status: "terminated" },
    ])).toEqual([{ id: "active", name: "Active carrier", status: "active", onHold: false }]);
  });
});

describe("script meter", () => {
  it("all items met is green 100", () => expect(computeScriptScore(items, res([]))).toMatchObject({ score: 100, band: "green" }));
  it("missing one required item caps at amber", () => expect(computeScriptScore(items, res(["a"])).band).toBe("amber"));
  it("missing two required items is red", () => expect(computeScriptScore(items, res(["a", "b"])).band).toBe("red"));
  it("partly done items earn half credit and don't count as missed", () => {
    const r = res([]).map((x) => (x.item_id === "a" || x.item_id === "b" ? { ...x, met: false, partial: true } : x));
    expect(computeScriptScore(items, r)).toMatchObject({ score: 88, band: "amber", missedRequired: 0 });
  });
  it("missing only an optional item stays green", () => expect(computeScriptScore(items, res(["h"])).band).toBe("green"));
});

describe("download name", () => {
  it("is Agent_Client_State_Date", () => expect(saleFileName("Noel George", "Mary O'Neil", "TX", "2026-12-09", "m4a")).toBe("Noel-George_Mary-O-Neil_TX_2026-12-09.m4a"));
});
