import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { interviewBookingLocked } from "@/lib/interview-eligibility";
export type { OverviewSlot } from "@/lib/calendly.server";
/** Public availability exposes slots and an opaque calendar id, never credentials. */
export const getOverviewSlots = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => z.object({ recruiterId: z.string().uuid().optional(), token: z.string().min(10).max(128).optional(), licensed: z.boolean().optional() }).parse(input ?? {}))
  .handler(async ({ data }) => {
    const { calendarForApplicant, calendarForApplicantToken } = await import("@/lib/interview/calendar.server");
    if (data.token) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: a } = await supabaseAdmin.from("applicants").select("licensed,licensing_cost_ready,scheduled_event_id").eq("confirmation_token", data.token).is("archived_at", null).maybeSingle();
      if (a && interviewBookingLocked(a)) return { slots: [], calendarId: null, format: "one_on_one" as const };
    }
    const { fetchCalSlots } = await import("@/lib/calcom.server");
    const calendar = data.token ? await calendarForApplicantToken(data.token) : await calendarForApplicant(data.recruiterId, data.licensed);
    return { slots: await fetchCalSlots(calendar), calendarId: calendar.id, format: calendar.format };
  });
