import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { interviewBookingLocked } from "@/lib/interview-eligibility";

const tokenSchema = z.string().min(10).max(128);

/** Only return booking details to someone holding this applicant's private link. */
export const getRescheduleDetails = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ token: tokenSchema }).parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("applicants")
      .select("id, first_name, scheduled_event_id, scheduled_event_start, requested_overview_at, scheduling_status, licensed, licensing_cost_ready")
      .eq("confirmation_token", data.token).is("archived_at", null).maybeSingle();
    if (!row) return { found: false as const };
    return { found: true as const, firstName: row.first_name, currentTime: row.scheduled_event_start ?? row.requested_overview_at, legacyBooking: !!row.scheduled_event_start && !row.scheduled_event_id, status: row.scheduling_status, bookingLocked: interviewBookingLocked(row) };
  });

export const chooseNewInterviewTime = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ token: tokenSchema, startIso: z.string().datetime({ offset: true }) }).parse(input))
  .handler(async ({ data }) => {
    const { chooseNewInterviewTime: choose } = await import("@/lib/reschedule.server");
    return choose(data);
  });
