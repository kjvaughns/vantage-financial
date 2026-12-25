# Interview attendance confirmations

## Goal
Give your team two simple checkboxes on each applicant profile before the interview is completed. They record that the applicant said they would attend—not that they attended or received a message.

## Profile changes
- Add an **Interview confirmations** section to the applicant profile, in both the full page and the side panel.
- Show two checkboxes:
  - **Booking confirmation** — Applicant confirmed they will attend when booking.
  - **Same-day confirmation** — Applicant confirmed again on the day of the interview.
- Start both unchecked for existing and new applicants. Booking an appointment or sending a reminder does not check either box.
- Team members who can currently edit that applicant can check or uncheck each item. Changes save immediately and remain after reloading.
- Keep the section visible before interview completion, including profiles without a booking; disable checking until an interview is scheduled.
- After interview completion, keep the saved confirmations available as read-only history in Interview status rather than showing unfinished tasks.
- Neither checkbox changes the pipeline stage, marks attendance, sends messages, or grants communication consent. Both remain independent of each other and do not become requirements for marking an interview complete.

## No Show
- Reuse the existing **No Show** status rather than adding a duplicate. The current status already displays as a red badge and starts the existing capped follow-up sequence when saved.
- Add an easy **Mark No Show** action beside the interview controls for scheduled, incomplete interviews. Ask for confirmation and explain that existing follow-up emails will start.
- A No Show does not erase the applicant's previous promises to attend and does not mark the interview complete.
- Keep interview completion and No Show separate. When explicitly marking a No Show applicant's interview completed, clear No Show back to Pending and stop its no-show follow-up sequence, without overwriting unrelated statuses.
- Do not automatically mark applicants No Show based on time or unchecked boxes.

## Booking changes
- Reset both checkboxes when the actual interview time or booking changes, or the interview is unscheduled, so an old promise does not apply to a new appointment.
- Keep the previous confirmation changes in the activity history.
- Preserve the existing calendar booking and rescheduling behavior, including pinned calendars and older booking support.

## Technical details
1. Add two nullable confirmation timestamps to the existing applicants table. A timestamp means checked; null means unchecked. Leave historical applicants unconfirmed and retain current access policies.
2. Add authenticated, caller-scoped confirmation updates that verify applicant editing access and a scheduled, incomplete interview. Surface failed or unauthorized saves instead of displaying a successful checkmark.
3. Log checks and unchecks with actor and time in the existing applicant activity history.
4. Render the controls through the shared ApplicantRecord so the full profile and drawer agree.
5. Reuse the existing recruiting-status vocabulary and follow-up behavior for No Show, with caller authorization and clear save errors.
6. Apply confirmation resets consistently across booking, rescheduling, and manual unscheduling paths. Prefer a database-side reset when saved booking identity or appointment time changes, so alternate write paths cannot retain stale confirmations. Do not reset on unrelated edits or repeated writes of the same booking/time.

## Verification
- Tests: checking/unchecking each confirmation independently; no automatic checks from booking/reminders; blocked edits after completion or without a scheduled interview; correct resets only when booking/time changes or scheduling is removed.
- Tests: No Show preserves confirmations, remains separate from completion, and completion clears only No Show and stops its follow-up.
- Verify unauthorized callers cannot edit confirmations or mark No Show.
- Browser checks on desktop and phone: full profile and drawer, both checkboxes, reload persistence, completed read-only history, No Show badge/action, and visible save errors.
- Verify existing applicants begin unchecked and no legacy communication consent is inferred.
- Use isolated test records; do not send real applicants follow-up emails during testing. Run relevant tests and check the latest build result before reporting completion.
