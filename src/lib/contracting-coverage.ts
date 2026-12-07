/** Browser-safe helpers for Team Coverage and Requests filters in Contracting. */
export type CoverageFilter = "all" | "full" | "missing" | "pending" | "writing";

type Contract = { profile_id: string; carrier_id: string; status: string; writing_number: string | null };
type Req = { profile_id: string; stage: string };

export type AgentCoverage = {
  profileId: string;
  carrierIds: string[];
  contracted: number;
  total: number;
  missingWriting: number;
  pending: number;
};

/** Active carriers an agent is appointed with, against all active carriers. */
export function computeCoverage(
  agentIds: string[],
  activeCarrierIds: string[],
  contracts: Contract[],
  requests: Req[],
): AgentCoverage[] {
  const active = new Set(activeCarrierIds);
  return agentIds.map((id) => {
    const mine = contracts.filter((c) => c.profile_id === id && c.status === "appointed" && active.has(c.carrier_id));
    const carrierIds = [...new Set(mine.map((c) => c.carrier_id))];
    return {
      profileId: id,
      carrierIds,
      contracted: carrierIds.length,
      total: active.size,
      missingWriting: mine.filter((c) => !c.writing_number?.trim()).length,
      pending: requests.filter((r) => r.profile_id === id && r.stage !== "completed").length,
    };
  });
}

export function matchesCoverage(c: AgentCoverage, f: CoverageFilter): boolean {
  if (f === "full") return c.total > 0 && c.contracted >= c.total;
  if (f === "missing") return c.contracted < c.total;
  if (f === "pending") return c.pending > 0;
  if (f === "writing") return c.missingWriting > 0;
  return true;
}

export type RequestBucket = "attention" | "progress" | "completed";
export const STALE_DAYS = 7;

export function daysOpen(createdAt: string, now = Date.now()): number {
  return Math.max(0, Math.floor((now - new Date(createdAt).getTime()) / 86_400_000));
}

export function requestBucket(r: { stage: string; created_at: string; updated_at?: string | null }, priority: boolean): RequestBucket {
  if (r.stage === "completed") return "completed";
  if (r.stage === "action_required" || priority) return "attention";
  return "progress";
}
