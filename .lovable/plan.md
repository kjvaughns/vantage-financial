# Fix interview confirmations and group interview bookings

## What I found

Two separate problems, both confirmed in the live data.

**1. The confirmation checkboxes ignore the time picked on the application.**
The checkboxes only unlock when a "confirmed booking time" is saved. They do not look at the time the applicant chose on their application. 75 applicants have a chosen time but no confirmed booking time, so their checkboxes are locked. Hassan Waller is one of them (December 29, 1:00 PM Central).

**2. Group interview bookings are only being saved for the first person in each session.**
Since November 30, every unlicensed group session shows the same pattern: the first applicant to pick a session is saved correctly, and everyone after them on that same session is not.

```text
Dec 15, 6 PM session   1 saved, 9 not saved
Dec 23, 1 PM session   1 saved, 3 not saved
Dec 29, 6 PM session   1 saved, 2 not saved
Licensed 1:1 calls     24 saved, 0 not saved
```

The cause: a group session is one shared calendar event, and the applicant records only allow each calendar event to be attached to one person. The second person's save is rejected and the failure is silent. 27 of the 75 locked applicants come from this.

What those applicants are missing today:
- Their booked time and calendar booking on their profile
- The app's interview reminder emails (these only start after the booking is saved)
- A safe way to reschedule (the app would create a second booking instead of moving theirs)

They are still moved to Interview Scheduled, which is why it looked fine in the pipeline. Three of them have a session still coming up.

## What I will change

### Step 1 - Confirm with one live test
Book a test attendee into an upcoming group session that already has someone in it, read exactly what the calendar returns, then remove the test attendee. This confirms the applicant really gets a seat and tells me what to store for each person.

### Step 2 - Let group sessions be saved for everyone
- Allow several applicants to share one group calendar event.
- Store each applicant's own seat in that session alongside the shared event.
- If saving a booking ever fails again, record it on the applicant's activity history instead of failing silently.

### Step 3 - Unlock the checkboxes
- Treat an applicant as having an interview when they have a confirmed booking time, or a chosen application time and are marked as scheduled.
- Apply the same rule in the profile, the save action and the database safeguard so they always agree.
- Show that time in the Interview confirmations section.
- Checkmarks still reset only when the interview time actually changes or is removed. Repairing a missing booking at the same time will not reset them.
- Completed interviews stay read-only, and applicants who never picked or booked a time stay locked with the "Schedule the interview" message.

### Step 4 - Repair the affected applicants
- Look up each affected group session in the calendar and match attendees by email.
- For matches, save the booking, seat and time on their profile.
- For the three with upcoming sessions, start their interview reminders.
- For past sessions, save the booking only. No reminder or other emails are sent.
- Give you a short list of anyone who picked a group time but is not actually in the calendar session, so they can be rebooked.

### Step 5 - Make group rescheduling safe
- Rescheduling a group applicant moves only their seat, never the whole session for everyone else.
- An applicant with a repaired booking moves that booking rather than creating a second one.

## What stays the same
- Licensed 1:1 booking, reserved times, age routing and calendar routing
- No Show tracking and its follow-up
- The meaning of the checkboxes: the applicant promised to attend
- Communication consent: nothing here marks anyone as consenting

## Technical details
- `applicants.scheduled_event_id` has a UNIQUE index (`applicants_scheduled_event_id_key`). Seated Cal.com bookings share one uid, so the post-booking update in `src/lib/applications.functions.ts` fails for the second attendee and is only logged to the console; `startSequence("interview_reminders")` sits in the success branch of that update.
- Migration: replace the unique index with a plain index; add nullable `scheduled_event_seat_id text`; update `guard_interview_confirmations`, `log_interview_confirmations` and `set_interview_confirmation` to use one effective time: `coalesce(scheduled_event_start, overview_scheduled_at, case when calendly_scheduled_at is not null then requested_overview_at end)`, with reset keyed on that effective time changing rather than on the booking id.
- Mirror that rule in `src/lib/interview-confirmation.ts` and use it for `interviewAt` in `applicant-record.tsx`.
- `src/lib/calcom.server.ts`: return the seat id from booking; seat-aware reschedule for group calendars. `src/lib/reschedule.functions.ts`: use the seat for group applicants.
- Check `src/routes/api/public/webhooks/calendly.ts` and the reminder dispatcher still behave with a shared event id.
- Repair is a one-off data update driven by Cal.com attendee lookups, not a blanket backfill.
- Tests: effective-time rule, shared event id for two applicants, reset behaviour, seat reschedule payload; extend the live database test file. Browser check on Hassan's profile at desktop and phone size.
