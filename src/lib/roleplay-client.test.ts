import { describe, expect, it } from "vitest";
import { createProspectScenario, publicProspectClient, STAGE_OBJECTIONS } from "./roleplay-scenario.server";
const setup = { dayId: "00000000-0000-4000-8000-000000000000", leadType: "veteran" as const, difficulty: "intermediate" as const, coverage: "without" as const };
describe("Fictional roleplay client", () => {
  it("excludes the do-not-call-list objection from every difficulty's shared objection pool", () => {
    expect(Object.values(STAGE_OBJECTIONS).flat().join(" ")).not.toMatch(/do[ -]not[ -]call|\bDNC\b/i);
    expect(STAGE_OBJECTIONS.intro).toContain("Who gave you my number?");
  });
  it("generates every requested contact field with safe fictional email and telephone values", () => {
    const c = createProspectScenario(setup).client;
    expect(c.firstName.length).toBeGreaterThan(0);
    expect(c.lastName.length).toBeGreaterThan(0);
    expect(c.email).toMatch(/^[a-z]+\.[a-z]+\.[a-f0-9]{8}@example\.com$/);
    expect(c.phone).toMatch(/^\(\d{3}\) 555-01\d{2}$/);
    expect(c.address).toMatch(/^\d+ Vantage Practice Lane$/);
    expect(c.state).toMatch(/^[A-Z]{2}$/);
    expect(c.zip).toMatch(/^\d{5}$/);
    expect(c.dateOfBirth).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
  it("keeps city, state and ZIP coherent", () => {
    const locations: Record<string, string> = { GA: "Atlanta:30303", TX: "Dallas:75201", FL: "Tampa:33602", OH: "Columbus:43215", NC: "Charlotte:28202", AZ: "Phoenix:85004", MO: "Kansas City:64106", TN: "Nashville:37203" };
    for (let i = 0; i < 40; i++) {
      const c = createProspectScenario(setup).client;
      expect(`${c.city}:${c.zip}`).toBe(locations[c.state]);
    }
  });
  it("keeps date of birth consistent with the prospect age", () => {
    const now = new Date("2026-11-28T15:34:00Z");
    for (let i = 0; i < 40; i++) {
      const s = createProspectScenario(setup, now);
      const birth = new Date(`${s.client.dateOfBirth}T00:00:00Z`);
      const upcoming = now.getUTCMonth() < birth.getUTCMonth() || (now.getUTCMonth() === birth.getUTCMonth() && now.getUTCDate() < birth.getUTCDate());
      expect(now.getUTCFullYear() - birth.getUTCFullYear() - Number(upcoming)).toBe(s.age);
      expect(s.client.age).toBe(s.age);
    }
  });
  it("does not expose scenario answers or private guidance in the lead sheet", () => {
    const scenario = createProspectScenario(setup);
    expect(Object.keys(publicProspectClient(scenario)).sort()).toEqual(["firstName", "lastName", "gender", "age", "email", "phone", "address", "city", "state", "zip", "dateOfBirth"].sort());
    expect(publicProspectClient(scenario).firstName).toBe(scenario.firstName);
  });
  it("randomizes a new client for each call", () => {
    const first = createProspectScenario(setup);
    const second = createProspectScenario(setup);
    expect(first.client.email).not.toBe(second.client.email);
  });
  it("generates veteran ages from 65 through 82 inclusive", () => {
    for (let i = 0; i < 100; i++) {
      const s = createProspectScenario(setup);
      expect(s.age).toBeGreaterThanOrEqual(65);
      expect(s.age).toBeLessThanOrEqual(82);
    }
  });
  it("keeps existing coverage and premium coherent with the selected coverage branch", () => {
    const without = createProspectScenario(setup);
    expect(without.existingCoverage.amount).toBe(0);
    expect(without.existingCoverage.monthlyPremium).toBe(0);
    const withCoverage = createProspectScenario({ ...setup, coverage: "with" });
    expect(withCoverage.existingCoverage.amount).toBeGreaterThan(0);
    expect(withCoverage.existingCoverage.monthlyPremium).toBeGreaterThan(0);
  });
  it("separates client recall from coverage ground truth and keeps it private", () => {
    for (let i = 0; i < 40; i++) {
      const s = createProspectScenario({ ...setup, coverage: "with" });
      const expected = {
        vague: { level: "vague", knowsType: false, knowsAmount: false, knowsPremium: false },
        partial: { level: "partial", knowsType: false, knowsAmount: true, knowsPremium: true },
        clear: { level: "clear", knowsType: true, knowsAmount: true, knowsPremium: true },
      };
      expect(s.coverageRecall).toEqual(expected[s.coverageRecall.level]);
      expect(s.existingCoverage.amount).toBeGreaterThan(0);
      expect(publicProspectClient(s)).not.toHaveProperty("coverageRecall");
    }
  });
  it("uses only invalid fictional Social Security prefixes from 900 through 999", () => {
    for (let i = 0; i < 100; i++) expect(createProspectScenario(setup).fictionalSsn).toMatch(/^9\d{2}-\d{2}-\d{4}$/);
  });
  it("uses the specified deliberately invalid bank numbers and stable account holder", () => {
    const s = createProspectScenario(setup);
    expect(s.banking.routingNumber).toBe("000000000");
    expect(s.banking.accountNumber).toBe("000123456789");
    expect(s.banking.accountHolder).toBe(`${s.client.firstName} ${s.client.lastName}`);
    expect(publicProspectClient(s)).not.toHaveProperty("banking");
    expect(publicProspectClient(s)).not.toHaveProperty("fictionalSsn");
    expect(publicProspectClient(s)).not.toHaveProperty("existingCoverage");
  });
});