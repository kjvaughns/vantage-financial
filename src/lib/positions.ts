/** Browser-safe position helpers. Positions with team access sync the internal leader role in set_position. */
export type Position = { key: string; label: string; short_code: string; percent_label: string | null; rank: number; grants_team_access: boolean; checklist: string[] };

export const positionLabel = (p: Pick<Position, "short_code" | "percent_label" | "label"> | undefined) =>
  p ? (p.percent_label ? `${p.label} (${p.short_code} ${p.percent_label})` : p.label) : "Agent";

export const hasTeamAccess = (positions: Position[], key: string | null | undefined) =>
  positions.find((p) => p.key === key)?.grants_team_access ?? false;

/** Every checklist item must be confirmed before a promotion is saved. */
export const checklistComplete = (p: Position | undefined, checked: string[]) =>
  !!p && p.checklist.every((item) => checked.includes(item));

/** Public titles only (no pay % or checklists), so every viewer can label teammates without reading the restricted ladder. */
export const POSITION_TITLES: Record<string, { label: string; short: string; rank: number }> = {
  agent: { label: "Agent", short: "AG", rank: 0 },
  sa: { label: "Supervising Agent", short: "SA", rank: 1 },
  sa2: { label: "Supervising Agent 2", short: "SA 2", rank: 2 },
  ga: { label: "General Agent", short: "GA", rank: 3 },
  ga2: { label: "General Agent 2", short: "GA 2", rank: 4 },
  mga: { label: "Master General Agent", short: "MGA", rank: 5 },
  vp: { label: "Vice President", short: "VP", rank: 6 },
  pr: { label: "President", short: "PR", rank: 7 },
  pa: { label: "Partner", short: "PA", rank: 8 },
  agency_owner: { label: "Agency Owner", short: "AO", rank: 9 },
};
export const positionTitle = (key: string | null | undefined) => POSITION_TITLES[key ?? "agent"] ?? POSITION_TITLES.agent!;
