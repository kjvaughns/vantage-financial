/** Pure rules for mirroring Cal.com bookings onto applicants; Cal.com is the source of truth for interview times. */
export type CalBooking = {
  uid: string;
  status?: string;
  start: string;
  eventTypeId?: number;
  createdAt?: string;
  attendees?: { email?: string; seatUid?: string }[];
};
export type AttendeeBooking = { uid: string; seatUid: string | null; startIso: string; eventTypeId: number | null; createdAt: string };
export type SyncApplicant = { scheduled_event_id: string | null; scheduled_event_seat_id: string | null; scheduled_event_start: string | null };
export type SyncPlan = { kind: "none" } | { kind: "seat"; seatUid: string } | { kind: "moved"; booking: AttendeeBooking };

const norm = (email: string | null | undefined) => (email ?? "").trim().toLowerCase();
const sameTime = (a: string | null | undefined, b: string) => !!a && new Date(a).getTime() === new Date(b).getTime();

/** Accepted, still-upcoming interview bookings grouped by attendee email (lowercased). */
export function upcomingByEmail(bookings: CalBooking[], eventTypeIds: ReadonlySet<number>, now = Date.now()): Map<string, AttendeeBooking[]> {
  const out = new Map<string, AttendeeBooking[]>();
  for (const b of bookings) {
    const start = new Date(b.start).getTime();
    if (b.status !== "accepted" || !Number.isFinite(start) || start <= now) continue;
    if (b.eventTypeId == null || !eventTypeIds.has(b.eventTypeId)) continue;
    for (const a of b.attendees ?? []) {
      const email = norm(a.email);
      if (!email) continue;
      const list = out.get(email) ?? [];
      list.push({ uid: b.uid, seatUid: a.seatUid ?? null, startIso: new Date(start).toISOString(), eventTypeId: b.eventTypeId, createdAt: b.createdAt ?? "" });
      out.set(email, list);
    }
  }
  return out;
}

/** What the portal must change so the applicant matches their upcoming Cal.com bookings. */
export function planBookingSync(applicant: SyncApplicant, mine: AttendeeBooking[]): SyncPlan {
  if (mine.length === 0) return { kind: "none" };
  const saved = mine.find((b) => b.uid === applicant.scheduled_event_id && sameTime(applicant.scheduled_event_start, b.startIso));
  if (saved) {
    return saved.seatUid && saved.seatUid !== applicant.scheduled_event_seat_id ? { kind: "seat", seatUid: saved.seatUid } : { kind: "none" };
  }
  // The saved booking is gone or moved: follow the booking made most recently.
  const latest = [...mine].sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.startIso.localeCompare(b.startIso))[0];
  return latest ? { kind: "moved", booking: latest } : { kind: "none" };
}

/** True only when Cal.com positively shows the applicant is no longer in their saved booking. */
export function leftBooking(booking: CalBooking | null | undefined, email: string): boolean {
  if (!booking?.uid) return false;
  if (booking.status === "cancelled") return true;
  if (!Array.isArray(booking.attendees)) return false;
  return !booking.attendees.some((a) => norm(a.email) === norm(email));
}

/** Cal.com signs each webhook body with HMAC-SHA256 (hex) in x-cal-signature-256. */
export async function validCalSignature(rawBody: string, signature: string | null, secret: string): Promise<boolean> {
  if (!signature || !secret) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(rawBody)));
  const expected = Array.from(mac, (b) => b.toString(16).padStart(2, "0")).join("");
  const given = signature.trim().toLowerCase();
  if (given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}
