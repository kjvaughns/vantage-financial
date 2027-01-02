import { z } from "zod";

/** Dates are calendar days, not timestamps, so they never shift with the reader's timezone. */
export const licensingFollowUpDateSchema = z.iso.date();

export function licensingFollowUpDate(licensed: boolean, ready: boolean | null | undefined, date: string | null | undefined): string | null {
  return !licensed && ready === false && date ? licensingFollowUpDateSchema.parse(date) : null;
}

export function isAvailableLicensingDate(date: Date, today = new Date()): boolean {
  return date.getFullYear() > today.getFullYear() || (
    date.getFullYear() === today.getFullYear() && (
      date.getMonth() > today.getMonth() || (date.getMonth() === today.getMonth() && date.getDate() >= today.getDate())
    )
  );
}