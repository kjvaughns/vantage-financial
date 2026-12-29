import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { decryptApiKey } from "@/lib/interview/calendar.server";
import { leftBooking, planBookingSync, upcomingByEmail, type CalBooking } from "@/lib/interview-booking-sync";

const CAL_API = "https://api.cal.com/v2";
/** Stable published address, so Cal.com keeps reaching the portal after renames or domain changes. */
export const CAL_WEBHOOK_URL = "https://project--3f1dbebe-878a-4486-9053-5bcaa27e59b8.lovable.app/api/public/webhooks/calcom";
const TRIGGERS = ["BOOKING_CREATED", "BOOKING_RESCHEDULED", "BOOKING_CANCELLED"];
const headers = (key: string) => ({ Authorization: `Bearer ${key}`, "cal-api-version": "2024-08-13", "Content-Type": "application/json" });

type CalendarRow = { id: string; event_type_id: number; enabled: boolean };
type Account = { key: string; rows: CalendarRow[] };

async function accounts(): Promise<Account[]> {
  const { data, error } = await supabaseAdmin.from("interview_calendars").select("id,event_type_id,enabled,encrypted_api_key");
  if (error) throw new Error("Could not load interview calendars.");
  const byKey = new Map<string, Account>();
  for (const row of data ?? []) {
    try {
      const key = await decryptApiKey(row.encrypted_api_key);
      const account = byKey.get(key) ?? { key, rows: [] };
      account.rows.push({ id: row.id, event_type_id: row.event_type_id, enabled: row.enabled });
      byKey.set(key, account);
    } catch (err) {
      console.error("Interview calendar key could not be read", row.id, err);
    }
  }
  return [...byKey.values()];
}

/** Ask Cal.com to notify the portal the moment a booking changes; the scheduled sync still covers missed notices. */
async function ensureWebhook(key: string) {
  const secret = process.env["CALCOM_WEBHOOK_SECRET"];
  if (!secret) return;
  const list = await fetch(`${CAL_API}/webhooks`, { headers: headers(key), signal: AbortSignal.timeout(15000) });
  if (!list.ok) return console.error("Cal.com webhook list failed", list.status);
  const json = (await list.json()) as { data?: { subscriberUrl?: string }[] };
  if ((json.data ?? []).some((w) => w.subscriberUrl === CAL_WEBHOOK_URL)) return;
  const res = await fetch(`${CAL_API}/webhooks`, {
    method: "POST", headers: headers(key), signal: AbortSignal.timeout(15000),
    body: JSON.stringify({ subscriberUrl: CAL_WEBHOOK_URL, triggers: TRIGGERS, active: true, secret }),
  });
  if (!res.ok) console.error("Cal.com webhook registration failed", res.status);
}

async function upcomingBookings(key: string, eventTypeIds: number[]): Promise<CalBooking[] | null> {
  const all: CalBooking[] = [];
  for (let page = 0; page < 10; page++) {
    const qs = new URLSearchParams({ status: "upcoming", eventTypeIds: eventTypeIds.join(","), take: "100", skip: String(page * 100) });
    const res = await fetch(`${CAL_API}/bookings?${qs}`, { headers: headers(key), signal: AbortSignal.timeout(20000) });
    if (!res.ok) {
      console.error("Cal.com bookings list failed", res.status);
      return null;
    }
    const json = (await res.json()) as { data?: CalBooking[]; pagination?: { hasNextPage?: boolean } };
    all.push(...(json.data ?? []));
    if (!json.pagination?.hasNextPage) return all;
  }
  return all;
}

async function bookingByUid(key: string, uid: string): Promise<CalBooking | null> {
  const res = await fetch(`${CAL_API}/bookings/${encodeURIComponent(uid)}`, { headers: headers(key), signal: AbortSignal.timeout(15000) });
  if (!res.ok) return null;
  const json = (await res.json()) as { data?: CalBooking };
  return json.data ?? null;
}

type Open = { id: string; email: string; created_at: string; interview_calendar_id: string | null; scheduled_event_id: string | null; scheduled_event_seat_id: string | null; scheduled_event_start: string | null; scheduling_status: string | null };

async function openApplicants(): Promise<Open[]> {
  const rows: Open[] = [];
  for (;;) {
    const { data, error } = await supabaseAdmin.from("applicants")
      .select("id,email,created_at,interview_calendar_id,scheduled_event_id,scheduled_event_seat_id,scheduled_event_start,scheduling_status")
      .is("archived_at", null).is("overview_completed_at", null)
      .order("created_at", { ascending: false }).order("id").range(rows.length, rows.length + 999);
    if (error) throw new Error("Could not load applicants for the calendar sync.");
    rows.push(...(data ?? []));
    if ((data?.length ?? 0) < 1000) return rows;
  }
}

/**
 * Mirror Cal.com onto applicants: a booking moved or made in Cal.com updates the applicant's
 * interview time, and a booking the applicant left is marked canceled. Safe to run repeatedly.
 */
export async function syncCalBookings(): Promise<{ moved: number; canceled: number }> {
  const result = { moved: 0, canceled: 0 };
  const groups = await accounts();
  if (groups.length === 0) return result;
  const applicants = await openApplicants();
  const engine = await import("@/lib/recruiting/stage-engine.server");

  for (const account of groups) {
    try { await ensureWebhook(account.key); } catch (err) { console.error("Cal.com webhook check failed", err); }
    const ids = [...new Set(account.rows.map((r) => r.event_type_id))];
    const bookings = await upcomingBookings(account.key, ids);
    if (!bookings) continue; // never infer cancellations from a failed read
    const byEmail = upcomingByEmail(bookings, new Set(ids));
    const rowIds = new Set(account.rows.map((r) => r.id));
    const handled = new Set<string>();

    for (const a of applicants) {
      const email = a.email.trim().toLowerCase();
      const mine = byEmail.get(email);
      if (mine) {
        if (handled.has(email)) continue; // the newest application owns the booking
        handled.add(email);
        const plan = planBookingSync(a, mine);
        if (plan.kind === "seat") {
          await supabaseAdmin.from("applicants").update({ scheduled_event_seat_id: plan.seatUid }).eq("id", a.id);
        } else if (plan.kind === "moved") {
          const b = plan.booking;
          const calendar = account.rows.find((r) => r.event_type_id === b.eventTypeId && r.enabled) ?? account.rows.find((r) => r.event_type_id === b.eventTypeId);
          // The time guard makes a concurrent webhook and scheduled run apply the change once.
          const { data: changed, error } = await supabaseAdmin.from("applicants").update({
            interview_calendar_id: calendar?.id ?? a.interview_calendar_id,
            scheduled_event_id: b.uid,
            scheduled_event_seat_id: b.seatUid,
            scheduled_event_start: b.startIso,
            scheduled_event_url: `https://cal.com/reschedule/${encodeURIComponent(b.uid)}`,
            requested_overview_at: b.startIso,
            calendly_scheduled_at: b.startIso,
            scheduling_status: "scheduled",
          }).eq("id", a.id).or(`scheduled_event_start.is.null,scheduled_event_start.neq.${b.startIso},scheduled_event_id.is.null,scheduled_event_id.neq.${b.uid}`).select("id");
          if (error) { console.error("Cal.com sync could not save a moved interview", a.id, error); continue; }
          if (!changed?.length) continue;
          result.moved++;
          try {
            await engine.stopSequence(a.id, "no_show_followup", "Interview rescheduled");
            await engine.startSequence(a.id, "interview_reminders", b.startIso);
            await engine.logActivity(a.id, a.scheduled_event_start ? "appointment_rescheduled" : "appointment_scheduled", a.scheduled_event_start ? "Interview rescheduled in Cal.com" : "Interview booked in Cal.com", { previous_start: a.scheduled_event_start, new_start: b.startIso, event_id: b.uid });
          } catch (err) { console.error("Cal.com sync follow-up failed", a.id, err); }
        }
        continue;
      }
      // No upcoming booking under this account: confirm with Cal.com before treating a future interview as canceled.
      if (!a.interview_calendar_id || !rowIds.has(a.interview_calendar_id) || !a.scheduled_event_id || a.scheduling_status === "canceled") continue;
      if (!a.scheduled_event_start || new Date(a.scheduled_event_start).getTime() <= Date.now()) continue;
      if (!leftBooking(await bookingByUid(account.key, a.scheduled_event_id), a.email)) continue;
      const { data: changed, error } = await supabaseAdmin.from("applicants").update({ scheduling_status: "canceled" }).eq("id", a.id).eq("scheduled_event_id", a.scheduled_event_id).select("id");
      if (error || !changed?.length) continue;
      result.canceled++;
      try {
        await engine.stopSequence(a.id, "interview_reminders", "canceled");
        await engine.logActivity(a.id, "appointment_canceled", "Interview canceled in Cal.com", { event_id: a.scheduled_event_id, start_time: a.scheduled_event_start });
      } catch (err) { console.error("Cal.com sync follow-up failed", a.id, err); }
    }
  }
  return result;
}
