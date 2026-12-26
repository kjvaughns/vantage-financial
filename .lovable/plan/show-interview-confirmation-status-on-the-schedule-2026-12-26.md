# Show interview confirmation status on the schedule

## Current state
- Calendar interviews currently show the time and applicant name, but no confirmation status.
- The schedule query does not fetch the existing booking-confirmation and same-day-confirmation timestamps.
- The applicant panel already has both confirmation checkboxes and their Text buttons, and saving a confirmation already refreshes calendar data.

## Step 1: Give the schedule the existing confirmation states
- Add the two existing confirmation timestamps to the caller-scoped calendar interview query.
- Carry them into interview events as simple confirmed/not-confirmed states.
- Keep the current Mine/All access rules, date filtering, pagination, tasks and interview-time behavior unchanged.
- No database or schema changes are needed.

## Step 2: Add two clear badges to every interview
- Show these badges in month, week, day and mobile agenda views:
  - Green **Booking confirmed** when the booking confirmation is checked; amber **Booking not confirmed** when it is not.
  - Green **Same-day confirmed** when the same-day confirmation is checked; amber **Same-day not confirmed** when it is not.
- Always use words as well as color, and let the badges wrap or stack in compact calendar cells without hiding the applicant's name or time.
- Clicking an interview continues to open the applicant panel, where the existing Text buttons and checkboxes are used.
- Badges only display status: they do not check a confirmation, send a text, change No Show, or mark attendance.

## Step 3: Keep badges in sync
- Reuse the existing calendar refresh after a confirmation is saved so checking or unchecking a box updates the schedule badges.
- Leave the confirmation timestamps, reset-on-reschedule behavior, completed-interview history and No Show rules unchanged.

## Verification
- In the browser, use temporary applicants to cover both confirmed, neither confirmed, booking only and same-day only.
- Check the badges in month, week, day and phone layouts; confirm names and times remain readable.
- Open an applicant from the schedule, change each checkbox and verify the corresponding badge updates after saving.
- Confirm tasks still look and behave the same, then run the existing tests and build checks.
