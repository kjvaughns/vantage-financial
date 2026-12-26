/** Cal.com cannot move a booking whose original start has already passed. */
export function isPastInterviewBooking(scheduledEventStart: string | null | undefined, now = Date.now()): boolean {
  if (!scheduledEventStart) return false;
  const start = new Date(scheduledEventStart).getTime();
  return Number.isFinite(start) && start < now;
}
