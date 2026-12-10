/** Calendar-date validation shared by the application and its submission. */
export const INSURACLOUD_AGENT_URL = "https://insuracloud.ai/join/agency/0c079786a91cf4fc40cd282bc09fda48";
export const INSURACLOUD_DISCORD_URL = "https://discord.gg/nsHqr2PEun";
export const INSURACLOUD_COURSE_URL = "https://getlicensed.insuracloud.ai/vantage";
/** Internal welcome page for 36+ licensed applicants — it carries the InsuraCloud links. */
export const INDEPENDENT_PAGE_PATH = "/independent";

export function applicantExternalDestination(birthDate: string, licensed: boolean | null, today = new Date()): string | null {
  if (!routesToInsuraCloud(birthDate, today) || licensed === null) return null;
  return licensed ? INDEPENDENT_PAGE_PATH : INSURACLOUD_COURSE_URL;
}

/** Licensed applicants routed to the independent welcome page get the same
 * welcome email as applicants moved to that stage by a recruiter. */
export function shouldSendIndependentAgentEmail(birthDate: string, licensed: boolean | null, today = new Date()): boolean {
  return licensed === true && routesToInsuraCloud(birthDate, today);
}

export function routesToInsuraCloud(birthDate: string, today = new Date()): boolean {
  const age = applicantAge(birthDate, today);
  return age !== null && age >= 36;
}

export function applicantAge(birthDate: string, today = new Date()): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(birthDate)) return null;
  const [year, month, day] = birthDate.split("-").map(Number);
  if (year === undefined || month === undefined || day === undefined || year < 1900) return null;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  let age = today.getUTCFullYear() - year;
  if (today.getUTCMonth() + 1 < month || (today.getUTCMonth() + 1 === month && today.getUTCDate() < day)) age -= 1;
  return age < 0 || date.getTime() > today.getTime() ? null : age;
}