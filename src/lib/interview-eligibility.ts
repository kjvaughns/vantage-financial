/** Who may book a 1:1 interview: unlicensed applicants first confirm they can cover their own pre-licensing cost. */
export const LICENSING_COST_RANGE = "$50–$100";

/** A new application may only include an interview time when the applicant is licensed or ready for the licensing cost. */
export function mayBookInterview(licensed: boolean | null | undefined, licensingCostReady: boolean | null | undefined): boolean {
  return licensed === true || (licensed === false && licensingCostReady === true);
}

/** Only an explicit "No" locks booking; older applicants who were never asked, and people already booked, are unaffected. */
export function interviewBookingLocked(a: { licensed: boolean | null; licensing_cost_ready: boolean | null; scheduled_event_id: string | null }): boolean {
  return a.licensed !== true && a.licensing_cost_ready === false && !a.scheduled_event_id;
}
