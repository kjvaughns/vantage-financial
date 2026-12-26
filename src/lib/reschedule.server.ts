import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { createCalBooking, fetchCalSlots, rescheduleCalBooking } from "@/lib/calcom.server";
import { calendarForApplicantToken } from "@/lib/interview/calendar.server";
import { isPastInterviewBooking } from "@/lib/interview-reschedule";

export async function chooseNewInterviewTime(data: { token: string; startIso: string }) {
  const { data: a, error } = await supabaseAdmin.from("applicants")
    .select("id, first_name, last_name, email, phone, licensed, state, scheduled_event_id, scheduled_event_seat_id, scheduled_event_start, scheduling_status")
    .eq("confirmation_token", data.token).is("archived_at", null).maybeSingle();
  if (error || !a) return { ok: false as const, error: "This interview link is invalid. Please reply to your application email." };
  if (a.scheduled_event_start && !a.scheduled_event_id) {
    return { ok: false as const, error: "This interview was booked before online changes were available. Please reply to your interview email so we can move it without creating a second booking." };
  }
  const calendar = await calendarForApplicantToken(data.token);
  const start = new Date(data.startIso);
  if (!Number.isFinite(start.getTime()) || start.getTime() < Date.now() + 10 * 60_000 || start.getTime() > Date.now() + 7 * 86400_000) {
    return { ok: false as const, error: "Please choose an available time in the next seven days." };
  }
  const slots = await fetchCalSlots(calendar);
  if (!slots.some((slot) => new Date(slot.startIso).getTime() === start.getTime())) {
    return { ok: false as const, error: "That time is no longer available. Please refresh and choose another." };
  }

  // Cal.com rejects moves of past bookings. A past interview is already over, so book the new time fresh.
  const replacePastBooking = Boolean(a.scheduled_event_id) && isPastInterviewBooking(a.scheduled_event_start);
  const booked = a.scheduled_event_id && !replacePastBooking
    ? await rescheduleCalBooking(a.scheduled_event_id, start.toISOString(), a.email, calendar, a.scheduled_event_seat_id)
    : await createCalBooking({
        startIso: start.toISOString(), name: `${a.first_name} ${a.last_name}`.trim(),
        email: a.email, phone: a.phone, licensed: a.licensed, notes: `Rescheduled applicant · State: ${a.state ?? "not provided"}`,
      }, calendar);
  if (!booked.ok) return { ok: false as const, error: booked.error };
  const uid = booked.uid || a.scheduled_event_id;
  const { error: saveError } = await supabaseAdmin.from("applicants").update({
    interview_calendar_id: calendar.id,
    scheduled_event_id: uid,
    scheduled_event_seat_id: booked.seatUid,
    scheduled_event_start: start.toISOString(),
    scheduled_event_url: "rescheduleUrl" in booked && typeof booked.rescheduleUrl === "string" && booked.rescheduleUrl ? booked.rescheduleUrl : uid ? `https://cal.com/reschedule/${encodeURIComponent(uid)}` : null,
    requested_overview_at: start.toISOString(),
    calendly_scheduled_at: start.toISOString(),
    scheduling_status: "scheduled",
  }).eq("id", a.id);
  if (saveError) {
    console.error("Interview rescheduled in Cal.com but CRM update failed", saveError);
    return { ok: false as const, error: "Your calendar time changed, but we couldn't update our records. Please reply to your interview email so we can confirm it." };
  }

  const { startSequence, stopSequence, loadApplicant, sendApplicantEmail } = await import("@/lib/recruiting/stage-engine.server");
  try {
    await stopSequence(a.id, "no_show_followup", "Interview rescheduled");
    await startSequence(a.id, "interview_reminders", start.toISOString());
    await supabaseAdmin.from("applicant_activities").insert({ applicant_id: a.id, event_type: "appointment_rescheduled", summary: `Interview moved to ${start.toISOString()}` });
    const applicant = await loadApplicant(a.id);
    if (applicant) await sendApplicantEmail(applicant, "reschedule-confirmation", { sendKey: `rescheduled:${a.id}:${start.toISOString()}` });
  } catch (followupError) {
    console.error("Interview booked but follow-up notification failed", followupError);
  }
  return { ok: true as const, startIso: start.toISOString() };
}
