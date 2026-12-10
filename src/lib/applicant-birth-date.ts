/** Calendar-date validation shared by the application and its submission. */
export const INSURACLOUD_AGENT_URL = "https://insuracloud.ai/join/agency/0c079786a91cf4fc40cd282bc09fda48";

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