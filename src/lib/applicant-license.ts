/** Stages at or past Onboarding mean the recruit is licensed. */
const LICENSED_STAGE_SLUGS = new Set(["onboarding", "training", "active-agent"]);

export type ApplicantStageInfo = { name: string; color: string; slug?: string };

export type ApplicantLicenseFields = {
  licensed?: boolean | null;
  current_stage_id?: string | null;
};

/**
 * A recruit counts as licensed when they're flagged that way or once they've
 * reached a stage at or past Onboarding. Shared so the CRM badges and the
 * licensed/unlicensed filter always agree.
 */
export function isLicensedApplicant(
  applicant: ApplicantLicenseFields,
  stageMap: Record<string, ApplicantStageInfo>,
): boolean {
  const slug = applicant.current_stage_id
    ? (stageMap[applicant.current_stage_id]?.slug ?? "")
    : "";
  return !!applicant.licensed || LICENSED_STAGE_SLUGS.has(slug);
}
