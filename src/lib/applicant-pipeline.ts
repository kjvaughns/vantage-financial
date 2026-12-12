/** Browser-safe helpers for the Applicants page: summary chips, stage aging, sorting, CSV. */

export const SUMMARY_CHIPS = ["active", "interviews", "stalled", "no_link", "independent"] as const;
export type SummaryChip = (typeof SUMMARY_CHIPS)[number];

export const SUMMARY_CHIP_LABELS: Record<SummaryChip, string> = {
  active: "Active in pipeline",
  interviews: "Interviews scheduled",
  stalled: "Pre-licensing stalled",
  no_link: "Waiting on contracting link",
  independent: "Independent hires",
};

export const STALL_DAYS = 7;
export const AGING_AMBER_DAYS = 7;
export const AGING_RED_DAYS = 14;

export type PipelineApplicant = {
  recruiting_status?: string | null;
  current_stage_id?: string | null;
  calendly_scheduled_at?: string | null;
  hired_at?: string | null;
  last_follow_up_at?: string | null;
  assigned_agentlink_link_id?: string | null;
  stage_entered_at?: string | null;
};

const DAY = 86_400_000;
export function daysBetween(iso: string | null | undefined, now: Date): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return null;
  return Math.max(0, Math.floor((now.getTime() - t) / DAY));
}

export function isClosed(a: PipelineApplicant): boolean {
  return a.recruiting_status === "declined" || a.recruiting_status === "independent";
}

/** Amber after 7 days in the same stage, red after 14. */
export function stageAgingTone(days: number | null): "neutral" | "amber" | "red" {
  if (days === null) return "neutral";
  if (days > AGING_RED_DAYS) return "red";
  if (days > AGING_AMBER_DAYS) return "amber";
  return "neutral";
}

export function matchesChip(
  a: PipelineApplicant,
  chip: SummaryChip,
  ctx: { licensed: boolean; onboardingStageIds: Set<string>; now: Date },
): boolean {
  if (chip === "independent") return a.recruiting_status === "independent";
  if (isClosed(a)) return false;
  switch (chip) {
    case "active":
      return true;
    case "interviews":
      return !!a.calendly_scheduled_at && !a.hired_at;
    case "stalled": {
      if (!a.hired_at || ctx.licensed) return false;
      const d = daysBetween(a.last_follow_up_at, ctx.now);
      return d === null || d > STALL_DAYS;
    }
    case "no_link":
      return !!a.current_stage_id && ctx.onboardingStageIds.has(a.current_stage_id) && !a.assigned_agentlink_link_id;
  }
}

export const PRIORITIES = ["hot", "warm", "cold"] as const;
export type Priority = (typeof PRIORITIES)[number];
export const PRIORITY_LABELS: Record<Priority, string> = { hot: "Hot", warm: "Warm", cold: "Cold" };
/** Older rows carry "normal", which means no priority picked yet. */
export function priorityOf(value: string | null | undefined): Priority | null {
  return (PRIORITIES as readonly string[]).includes(value ?? "") ? (value as Priority) : null;
}
const PRIORITY_RANK: Record<Priority, string> = { hot: "3", warm: "2", cold: "1" };

/** Neighbouring open pipeline stage; closed outcomes are never reached this way. */
export function adjacentStageId(
  stages: { id: string; position?: number | null }[],
  currentId: string | null | undefined,
  direction: "next" | "previous",
): string | null {
  const ordered = [...stages].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const i = ordered.findIndex((s) => s.id === currentId);
  if (i === -1) return null;
  const target = ordered[direction === "next" ? i + 1 : i - 1];
  return target?.id ?? null;
}

export const SORT_KEYS = ["applied", "active", "follow_up", "recruiter", "priority"] as const;
export type SortKey = (typeof SORT_KEYS)[number];

type Sortable = {
  created_at?: string | null;
  updated_at?: string | null;
  next_follow_up_at?: string | null;
  referring_recruiter_name?: string | null;
  priority?: string | null;
};

export function sortApplicants<T extends Sortable>(rows: T[], key: SortKey, dir: "asc" | "desc"): T[] {
  const val = (r: T): string | null =>
    key === "applied"
      ? r.created_at ?? null
      : key === "active"
        ? r.updated_at ?? null
        : key === "follow_up"
          ? r.next_follow_up_at ?? null
          : key === "priority"
            ? (priorityOf(r.priority) ? PRIORITY_RANK[priorityOf(r.priority)!] : null)
            : r.referring_recruiter_name?.toLowerCase() ?? null;
  const sign = dir === "asc" ? 1 : -1;
  return [...rows].sort((x, y) => {
    const a = val(x);
    const b = val(y);
    if (a === b) return 0;
    if (a === null) return 1; // blanks always last
    if (b === null) return -1;
    return a < b ? -sign : sign;
  });
}

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? "" : String(v);
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s; // block spreadsheet formulas
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function applicantsCsv(
  rows: Array<{ name: string; email: string; phone: string; state: string; recruiter: string; license: string; stage: string; applied: string }>,
): string {
  const head = ["Name", "Email", "Phone", "State", "Recruiter", "License", "Stage", "Applied"];
  const lines = rows.map((r) =>
    [r.name, r.email, r.phone, r.state, r.recruiter, r.license, r.stage, r.applied].map(csvCell).join(","),
  );
  return [head.join(","), ...lines].join("\r\n");
}

/** Bulk moves to an outcome that emails the applicant need an explicit confirmation. */
export function bulkMoveNeedsConfirm(target: string): boolean {
  return target === "independent" || target === "declined";
}
