# Interview confirmation text shortcuts

## What you will be able to do

Add a **Text** button beside each interview confirmation checkbox, on applicant profiles and in the applicant panel opened from the calendar. Each button prepares the message for that applicant in your phone’s messaging app. You review it and press Send yourself.

The checkboxes still mean the applicant said they will attend. Opening or sending a text does not check either box or mark them contacted automatically, because the app cannot confirm what happened in your messaging app.

## Exact messages

**Booking confirmation**

> Yooo what’s good [Applicant first name]! This is [logged-in agent’s name] with Vantage Financial. Just saw you booked with us for [Date] at [Time]. That time still works for you?

Use the signed-in agent’s full profile name, the applicant’s first name, and the current saved interview date and time. Include the weekday and date, and label the time in Central Time so it cannot be confused with the sender’s phone timezone.

**Same-day confirmation**

> Yoo [Applicant first name], we still good for today?

Keep these as the two requested messages. The follow-up, 15-minute reminder, and missed-interview scripts in your screenshots are not part of this change.

## 1. Applicant profiles

- Put **Text** immediately beside **Booking confirmation** and **Same-day confirmation** in both the full profile and side panel.
- Prepare the correct applicant phone number and message using one shared message formatter.
- Offer a preview with **Open Messages** and **Copy text**, including a desktop fallback when no messaging app is available.
- Never insert a made-up name or date. Explain missing information and disable the affected shortcut until it is available.
- Preserve existing confirmation saving, read-only history after interview completion, closed-record restrictions, and reset behavior when the interview changes.
- These are manual, person-to-person drafts—not automated SMS. Do not infer automated SMS consent from old applicant records or change communication consent.

## 2. Calendar / schedule

- Clicking an interview applicant’s name on the portal calendar will open their applicant side panel, with both checkboxes and Text buttons available immediately.
- Keep the calendar visible behind the panel so you can close it and work down that day’s list.
- Preserve task actions and existing Mine/All access restrictions.
- Correct the calendar’s appointment date source: it currently uses `calendly_scheduled_at`, while the confirmation section uses the shared effective interview time. Use the effective interview time for calendar filtering, placement, and display so these shortcuts match the actual scheduled interview, including reschedules.
- Refresh the relevant calendar and applicant views after confirmation edits, and surface loading failures rather than showing an empty calendar.

## 3. Personal-applicant email shortcuts

- Add **Text booking confirmation** and **Text same-day confirmation** to the recruiting agent’s new-applicant alert, alongside the existing **Open in the portal** button.
- These buttons open that applicant’s signed-in portal message preview with the selected draft already prepared. Then **Open Messages** opens your phone’s messaging app.
- This short portal step is intentional: it uses whoever is actually logged in, reads the latest interview time after rescheduling, and checks their permission to view the applicant. A forwarded or old email must not use a stale time or the wrong sender name.
- Preserve the shortcut through sign-in when necessary. Put only the applicant ID and message type in the link—not phone numbers or message content.
- Only include interview shortcuts for alerts about applicants with an interview; do not add them to applicant-facing emails or unrelated agency/independent alerts without a scheduled interview.
- Existing delivered emails will not change; new alerts will contain the buttons after publishing.

## Technical details

- Add a browser-safe helper for the two fixed templates, phone normalization, and properly encoded SMS links, reusing the shared interview-time and date-format helpers.
- Reuse the signed-in profile lookup rather than the applicant’s assigned recruiter for the sender name.
- Share the confirmation/text controls between profile and calendar entry points.
- Add a validated optional message-type search parameter to the applicant page, preserving existing filters and applicant access checks.
- The personal new-applicant alert is currently sent through `sendAgentNewApplicant` and its dedicated React Email template. Update that real delivery path without changing the applicant catalog dispatcher or replacing any existing applicant email actions.
- Use caller-scoped reads for the calendar’s effective-time range; avoid loading all applicants and filtering in the browser. No new SMS service, credentials, automated sending, or stored message queue is needed.
- No new applicant data columns are required.

## Verification

- Unit tests for the exact two messages, applicant first names, signed-in sender names, Central Time including daylight saving, missing values, phone formatting, and SMS URL encoding.
- Calendar tests confirming placement by the actual interview time, including application-picked bookings and reschedules, with existing scope restrictions intact.
- Email rendering tests for both signed-in portal links and retaining the existing applicant link; no unrelated email buttons changed.
- Browser checks on desktop and phone: both profile entry points, calendar-to-applicant flow, correct text preview, Copy text, and email deep links.
- Confirm that opening either draft leaves both attendance checkboxes untouched, and that actual checkbox edits still save and survive reload.
- Check SMS link contents in the browser; actual handoff and prefilled text in iPhone/Android Messages require a real-device check, since the sandbox cannot open those apps or verify delivery.
