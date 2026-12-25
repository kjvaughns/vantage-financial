export type InterviewConfirmationAction = "booking" | "same_day" | "no_show";
export type InterviewConfirmationState = {
  scheduled_event_start?: string | null;
  overview_scheduled_at?: string | null;
  overview_completed_at?: string | null;
};

export function interviewConfirmationError(a: InterviewConfirmationState, completedStage = false): string | null {
  if (a.overview_completed_at || completedStage) return "This interview is completed. Confirmations are read-only.";
  if (!a.scheduled_event_start && !a.overview_scheduled_at) return "Schedule the interview before confirming attendance.";
  return null;
}
