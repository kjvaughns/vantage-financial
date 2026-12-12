import { describe, expect, it } from "vitest";
import { applicantsCsv, bulkMoveNeedsConfirm, matchesChip, sortApplicants, stageAgingTone } from "./applicant-pipeline";

const now = new Date("2026-12-10T12:00:00Z");
const ctx = { licensed: false, onboardingStageIds: new Set(["onb"]), now };
const ago = (d: number) => new Date(now.getTime() - d * 86_400_000).toISOString();

describe("stage aging", () => {
  it("is amber after 7 days and red after 14", () => {
    expect(stageAgingTone(7)).toBe("neutral");
    expect(stageAgingTone(8)).toBe("amber");
    expect(stageAgingTone(14)).toBe("amber");
    expect(stageAgingTone(15)).toBe("red");
  });
});

describe("summary chips", () => {
  it("counts pre-licensing stalled after 7+ days without follow-up", () => {
    expect(matchesChip({ hired_at: ago(30), last_follow_up_at: ago(8) }, "stalled", ctx)).toBe(true);
    expect(matchesChip({ hired_at: ago(30), last_follow_up_at: ago(3) }, "stalled", ctx)).toBe(false);
    expect(matchesChip({ hired_at: ago(30) }, "stalled", { ...ctx, licensed: true })).toBe(false);
  });
  it("flags onboarding applicants without a contracting link", () => {
    expect(matchesChip({ current_stage_id: "onb" }, "no_link", ctx)).toBe(true);
    expect(matchesChip({ current_stage_id: "onb", assigned_agentlink_link_id: "l" }, "no_link", ctx)).toBe(false);
  });
  it("keeps closed applicants out of active but counts independents", () => {
    expect(matchesChip({ recruiting_status: "independent" }, "active", ctx)).toBe(false);
    expect(matchesChip({ recruiting_status: "independent" }, "independent", ctx)).toBe(true);
    expect(matchesChip({ recruiting_status: "declined" }, "active", ctx)).toBe(false);
  });
});

describe("sorting and export", () => {
  it("sorts with blanks last", () => {
    const rows = [{ created_at: "2026-01-02" }, { created_at: null }, { created_at: "2026-01-01" }];
    expect(sortApplicants(rows, "applied", "asc").map((r) => r.created_at)).toEqual(["2026-01-01", "2026-01-02", null]);
  });
  it("neutralizes spreadsheet formulas in CSV", () => {
    const csv = applicantsCsv([{ name: "=HACK()", email: "a@b.c", phone: "", state: "TX", recruiter: "", license: "Licensed", stage: "Hired", applied: "" }]);
    expect(csv.split("\r\n")[1]?.startsWith("'=HACK()")).toBe(true);
  });
  it("confirms bulk moves that send emails", () => {
    expect(bulkMoveNeedsConfirm("independent")).toBe(true);
    expect(bulkMoveNeedsConfirm("declined")).toBe(true);
    expect(bulkMoveNeedsConfirm("some-stage-id")).toBe(false);
  });
});

import { adjacentStageId as adj, priorityOf as pri, sortApplicants as sortA } from "./applicant-pipeline";
describe("priority and stage steps", () => {
  it("treats legacy normal as no priority and sorts hot first, blanks last", () => {
    expect(pri("normal")).toBeNull();
    const rows = [{ id: "c", priority: "cold" }, { id: "n", priority: "normal" }, { id: "h", priority: "hot" }, { id: "w", priority: "warm" }];
    expect(sortA(rows, "priority", "desc").map((r) => r.id)).toEqual(["h", "w", "c", "n"]);
  });
  it("steps between open stages by position and stops at the ends", () => {
    const stages = [{ id: "b", position: 2 }, { id: "a", position: 1 }, { id: "c", position: 3 }];
    expect(adj(stages, "b", "next")).toBe("c");
    expect(adj(stages, "b", "previous")).toBe("a");
    expect(adj(stages, "c", "next")).toBeNull();
    expect(adj(stages, "a", "previous")).toBeNull();
    expect(adj(stages, "independent", "next")).toBeNull();
  });
});
