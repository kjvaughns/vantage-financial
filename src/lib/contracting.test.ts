import { describe, expect, it } from "vitest";
import { carrierPortalHref, isPriority, normalizeCarrierPortalUrl, requiresCarrier, summarize } from "./contracting";

const now = new Date("2026-12-06T12:00:00Z");
const base = { carrier_id: "c1", due_at: null, updated_at: "2026-12-05T12:00:00Z" };

describe("contracting rules", () => {
  it("appointment, comp change and release requests need a carrier", () => {
    expect(requiresCarrier("new_appointment")).toBe(true);
    expect(requiresCarrier("comp_change")).toBe(true);
    expect(requiresCarrier("release")).toBe(true);
    expect(requiresCarrier("other")).toBe(false);
  });
  it("flags requests waiting on action, overdue or stale, never completed ones", () => {
    expect(isPriority({ ...base, stage: "action_required" }, now)).toBe(true);
    expect(isPriority({ ...base, stage: "processing" }, now)).toBe(false);
    expect(isPriority({ ...base, stage: "processing", updated_at: "2026-11-20T00:00:00Z" }, now)).toBe(true);
    expect(isPriority({ ...base, stage: "submitted", due_at: "2026-12-01T00:00:00Z" }, now)).toBe(true);
    expect(isPriority({ ...base, stage: "completed", due_at: "2026-12-01T00:00:00Z" }, now)).toBe(false);
  });
  it("counts outstanding requests per carrier excluding completed", () => {
    const s = summarize([
      { ...base, stage: "submitted" },
      { ...base, stage: "completed" },
      { ...base, stage: "approved", carrier_id: "c2" },
    ]);
    expect(s.open).toBe(2);
    expect(s.outstandingByCarrier).toEqual({ c1: 1, c2: 1 });
  });
  it("turns edited carrier addresses into working https links", () => {
    expect(normalizeCarrierPortalUrl("aflac.com")).toBe("https://aflac.com/");
    expect(normalizeCarrierPortalUrl("  www.gtl.com/agent  ")).toBe("https://www.gtl.com/agent");
    expect(normalizeCarrierPortalUrl("https://agents.example.com/login?next=home")).toBe("https://agents.example.com/login?next=home");
  });
  it("allows clearing a carrier link and rejects non-web or invalid addresses", () => {
    expect(normalizeCarrierPortalUrl("")).toBeNull();
    expect(normalizeCarrierPortalUrl(null)).toBeNull();
    expect(carrierPortalHref("javascript:alert(1)")).toBeNull();
    expect(() => normalizeCarrierPortalUrl("not a website")).toThrow("valid carrier website");
  });
});
