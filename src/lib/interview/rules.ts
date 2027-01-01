export const CALENDAR_ROLES = ["leader", "manager", "admin", "super_admin"];
export function canManageCalendar(actorId: string, roles: string[], ownerId: string) {
  return roles.includes("super_admin") || (actorId === ownerId && roles.some((r) => CALENDAR_ROLES.includes(r)));
}
export function matchesCalendar(shown: string | null, resolved: string | null) {
  return shown === resolved;
}
export function bookingPayload(input: { startIso: string; name: string; email: string; phone?: string | null; notes?: string | null; licensed?: boolean; instagram?: string | null; timeZone?: string }, calendar: { username: string; eventSlug: string; eventTypeId?: number; timezone: string; custom: boolean }) {
  return {
    start: new Date(input.startIso).toISOString(),
    ...(calendar.eventTypeId ? { eventTypeId: calendar.eventTypeId } : { username: calendar.username, eventTypeSlug: calendar.eventSlug }),
    attendee: { name: input.name, email: input.email, timeZone: input.timeZone || calendar.timezone, ...(input.phone ? { phoneNumber: input.phone } : {}) },
    // Company-specific required fields belong only to the company event, not other leaders' events.
    bookingFieldsResponses: { ...(!calendar.custom ? { "Recruit-Status": input.licensed ? "Licensed" : "Unlicensed", ...(input.instagram ? { "Instagram-Handle": input.instagram } : {}) } : {}), ...(input.notes ? { notes: input.notes } : {}) },
  };
}
export type CalendarAudience = "both" | "licensed" | "unlicensed";
/** Interviews are 1:1: an event with several seats per time would put applicants in the same call. */
export function isGroupEvent(seats?: { disabled?: boolean; seatsPerTimeSlot?: number }) {
  return seats?.disabled === false && (seats.seatsPerTimeSlot ?? 0) > 1;
}
/** Whether a leader's interview event takes applicants with this license status. */
export function audienceCovers(audience: string, licensed: boolean) {
  return audience === "both" || audience === (licensed ? "licensed" : "unlicensed");
}
/** Each applicant group may be covered by at most one event per leader. */
export function audienceConflict(audiences: string[]) {
  for (const group of [true, false]) if (audiences.filter((a) => audienceCovers(a, group)).length > 1) return `Only one event can be for ${group ? "licensed" : "unlicensed"} applicants.`;
  return null;
}

/** The company owner's saved events are the fallback for applicants no leader calendar covers. */
export const COMPANY_OWNER_EMAIL = "kjvaughns13@gmail.com";
/** Pick the one saved event whose audience covers the applicant (null license = agency call, routed as licensed). */
export function pickByAudience<T extends { audience: string }>(rows: T[], licensed: boolean | null | undefined): T | undefined {
  return rows.find((r) => audienceCovers(r.audience, licensed !== false));
}
