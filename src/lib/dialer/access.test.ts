import { describe, expect, it, vi } from "vitest";
import { hasDialerRelease, requireDialerRelease } from "./access.server";
import { submitDialerRequest } from "./request.server";

describe("Dialer Support release gate", () => {
  it("blocks requests before release without reading or writing dialer details", async () => {
    const db = { rpc: vi.fn().mockResolvedValue({ data: false, error: null }), from: vi.fn() };
    await expect(submitDialerRequest(db, "unreleased-agent", { agent_name: "Test Agent", lead_types: ["FEX"], states: ["TX"] })).rejects.toThrow("full or conditional release");
    expect(db.rpc).toHaveBeenCalledWith("dialer_release_ok", { _uid: "unreleased-agent" });
    expect(db.from).not.toHaveBeenCalled();
  });

  it("allows an agent approved by the stored release check", async () => {
    const db = { rpc: vi.fn().mockResolvedValue({ data: true, error: null }) };
    await expect(requireDialerRelease(db, "released-agent")).resolves.toBeUndefined();
  });

  it("does not treat a failed release lookup as permission", async () => {
    const db = { rpc: vi.fn().mockResolvedValue({ data: null, error: { message: "Lookup failed" } }) };
    await expect(hasDialerRelease(db, "agent")).rejects.toThrow("Lookup failed");
  });
});