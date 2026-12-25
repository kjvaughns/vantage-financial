export type InterviewConfirmationAction = "booking" | "same_day" | "no_show";
export type InterviewConfirmationState = {
  scheduled_event_start?: string | null;
  overview_scheduled_at?: string | null;
  calendly_scheduled_at?: string | null;
  requested_overview_at?: string | null;
  overview_completed_at?: string | null;
};

/**
 * The applicant's interview time: a saved booking, a manual schedule, or the time picked on the
 * application once they are marked as scheduled. Mirrors public.applicant_interview_at in the database.
 */
export function interviewTime(a: InterviewConfirmationState): string | null {
  return a.scheduled_event_start ?? a.overview_scheduled_at ?? (a.calendly_scheduled_at ? a.requested_overview_at ?? null : null);
}

export function interviewConfirmationError(a: InterviewConfirmationState, completedStage = false): string | null {
  if (a.overview_completed_at || completedStage) return "This interview is completed. Confirmations are read-only.";
  if (!interviewTime(a)) return "Schedule the interview before confirming attendance.";
  return null;
}
