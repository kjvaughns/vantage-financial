# One optional communication consent

## Current state

- The main application requires its generic consent checkbox, the agency application requires its contact checkbox, and the licensed independent path submits without showing a checkbox. Their server paths currently write `consent_contact: true`.
- The live `applicants` table has only `consent_contact`, a required boolean that defaults to `true`. All 489 existing applicants have it set to `true`; there is no separate record showing that they agreed to automated SMS under the new wording.
- The main form also says “By applying you agree to be contacted,” which would contradict optional consent.

## Step 1: Use one optional checkbox

- Replace the main and agency consent checkboxes with one shared checkbox using this wording:

  “I agree to receive calls, text messages, and emails from Vantage Financial regarding my application, interview confirmations, appointment reminders, rescheduling and licensing progress. Message frequency varies. Message and data rates may apply. Reply STOP to opt out or HELP for assistance. Consent is not required to apply. View our Privacy Policy and Terms of Service.”

- Make **Privacy Policy** link to `/privacy` and **Terms of Service** link to `/terms`.
- Show the same checkbox on the standard, Builder/Owner agency, and licensed independent application paths. Do not add a second consent checkbox.
- Remove the required-consent validation and the footer sentence that says applying itself is consent. Applicants can submit and book whether the box is checked or unchecked.
- Send the actual checkbox value to the server; remove the hardcoded `true` values on public application submissions. Existing application processing, booking and email notifications continue either way.

## Step 2: Keep old consent separate from new consent

- Add nullable `communication_consent_version` and `communication_consent_at` fields to `applicants`.
- Keep `consent_contact` for compatibility, but for new public submissions store the actual checkbox value there and record the new wording version. Store `communication_consent_at` only when the box is checked.
- Leave every existing applicant’s `communication_consent_version` and `communication_consent_at` as `NULL`. Do not backfill them from the old `consent_contact = true` value.
- On resubmission, record the new checkbox choice rather than inheriting an earlier `true`; an unchecked box must never become consent.
- Manual applicant creation and agent-invite paths do not show this consent wording, so they must not receive the new communication-consent version or timestamp.
- Update the submission database function so an omitted or false consent value cannot silently become `true` on a new application.

## Step 3: Align the legal pages and future messaging

- Update the Privacy Policy and Terms of Service to describe the single optional call/text/email consent, that consent is not required to apply, and that STOP/HELP applies to texts.
- Any future automated SMS sending must require affirmative consent under the new wording (`consent_contact = true` with the new consent timestamp/version), never the legacy boolean alone. No SMS-sending integration is present in the current app code, so this change does not alter an existing sender.

## Verification

- Test checked and unchecked submissions for the standard, agency and licensed independent paths; unchecked applications must succeed without a consent error.
- Verify the two legal links and that no second consent checkbox or implied-consent footer remains.
- Verify a new checked applicant has the new version and timestamp, a new unchecked applicant does not, and all pre-change applicants still have `NULL` in both new fields.
- Test resubmission with the box unchecked so previous `true` values are not inherited.
- Run the focused tests and build checks, then check the forms in the browser on desktop and phone before publishing.
