# Let confirmation checkboxes be clicked before an interview time is saved

## What is happening

On Hassan Waller's profile the checkboxes are greyed out with the note "Schedule the interview before confirming attendance." He is in the Interview Scheduled stage, but no interview time is saved on his record. The checkboxes were built to stay locked until a time is saved.

This is not a one-off: 49 of the 172 people in Interview Scheduled have no saved time, and everyone in New Applicant and Contacted has none either. So the lock blocks most of the profiles you would want to use it on.

## The change

- Both checkboxes, **Booking confirmation** and **Same-day confirmation**, become clickable on every applicant whose interview is not completed, whether or not a time is saved.
- Remove the "Schedule the interview before confirming attendance" note.
- Everything else stays as it is:
  - Completed interviews show the checkmarks as read-only history.
  - Closed applicants stay locked.
  - Checkmarks still clear when an interview time is booked, changed or removed, because the promise was for the earlier time.
  - **Mark No Show** still appears only when there is an interview time to miss.
  - The checkmarks still do not move stages, send messages or count as attendance.

## Technical details

- `src/lib/interview-confirmation.ts`: drop the "no schedule" branch from `interviewConfirmationError`; keep the completed branch.
- Database migration: update `guard_interview_confirmations` and `set_interview_confirmation` to stop rejecting `booking` / `same_day` when there is no schedule. Keep the completed-stage lock, the reset on booking change, the caller-scoped (security invoker) write and the schedule requirement for `no_show`.
- `src/components/vantage/applicant-record.tsx`: no logic change beyond the helper; the hint line disappears with the reason.
- Tests: update `interview-confirmation.test.ts` and the opt-in `interview-confirmation.database.test.ts` (unscheduled applicant can now be checked and unchecked; completed and anonymous remain blocked; No Show without a time remains blocked).
- Update the safeguard rule in `src/lib/AGENTS.md` and the memory note on interview confirmations.

## Verification

- Run the focused and live tests.
- In the signed-in preview, on a temporary applicant with no interview time: check and uncheck both boxes, reload, confirm they stick; confirm a completed applicant is still read-only. Desktop and phone. Remove the temporary record.
