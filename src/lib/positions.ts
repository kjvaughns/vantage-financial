/** Browser-safe position helpers. Positions with team access sync the internal leader role in set_position. */
export type Position = { key: string; label: string; short_code: string; percent_label: string | null; rank: number; grants_team_access: boolean; checklist: string[] };

export const positionLabel = (p: Pick<Position, "short_code" | "percent_label" | "label"> | undefined) =>
  p ? (p.percent_label ? `${p.label} (${p.short_code} ${p.percent_label})` : p.label) : "Agent";

export const hasTeamAccess = (positions: Position[], key: string | null | undefined) =>
  positions.find((p) => p.key === key)?.grants_team_access ?? false;

/** Every checklist item must be confirmed before a promotion is saved. */
export const checklistComplete = (p: Position | undefined, checked: string[]) =>
  !!p && p.checklist.every((item) => checked.includes(item));
