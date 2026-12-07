import { describe, expect, it } from "vitest";
import { checklistComplete, hasTeamAccess, type Position } from "./positions";

const P = (key: string, team: boolean, checklist: string[] = []): Position =>
  ({ key, label: key, short_code: key, percent_label: null, rank: 0, grants_team_access: team, checklist });
const ladder = [P("agent", false), P("sa", true, ["$20k", "2 downlines", "3-month wait"]), P("ga", true)];

describe("positions", () => {
  it("only SA and up get team access", () => {
    expect(hasTeamAccess(ladder, "agent")).toBe(false);
    expect(hasTeamAccess(ladder, "sa")).toBe(true);
    expect(hasTeamAccess(ladder, "ga")).toBe(true);
  });
  it("requires every checklist item before promoting", () => {
    const sa = ladder[1];
    expect(checklistComplete(sa, ["$20k", "2 downlines"])).toBe(false);
    expect(checklistComplete(sa, ["$20k", "2 downlines", "3-month wait"])).toBe(true);
  });
});
