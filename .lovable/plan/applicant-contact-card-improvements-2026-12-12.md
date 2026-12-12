# Applicant contact card improvements

Six additions to the applicant profile. Each one ships separately and changes nothing about how stages, emails or contracting work.

## 1. Copy buttons and last contact
- A small copy icon next to the phone and email that shows a "Copied" confirmation.
- Under the Call / Text / Email buttons: "Last contacted N days ago", or "Never contacted".
- Using Call, Text or Email from the card updates that date.

## 2. Application answers panel
A read-only "Application" panel on the Overview tab that shows:
- How they heard about you, who referred them, and the referral link they used
- Watched the video (date)
- Licensed yes/no and their date of birth/age, which are already on the card
- US citizen or authorized to work: this answer isn't saved today, so new applications start saving it and older applicants show "—"

## 3. Interview card
- At the top of Overview: the booked interview time, with Reschedule and Cancel links.
- No booking yet: "No interview booked", with a button that copies the booking link.
- Reschedule uses the existing confirmation-link flow, so it never creates a second booking.

## 4. Quick stage buttons in the header
- "← Previous stage" and "Next stage →" buttons next to the stage badge.
- They use the same move logic as the dropdown and the Pipeline board, so closed stages, the independent email and the reopen rules behave exactly as they do now.
- Independent and Declined still ask for confirmation first.

## 5. Priority (hot / warm / cold)
- A three-option picker in the header, saved on the applicant.
- A matching colored dot on the Applicants list and Pipeline cards, plus a "Priority" sort and filter.

## 6. Recent activity preview
- The latest three timeline entries on the Overview tab, with a "See all" link to the Activity tab.

## Technical details
- The work is mostly in `src/components/vantage/applicant-record.tsx`. Existing columns: `last_contacted_at`, `priority`, `referral_source`, `referred_by_name_snapshot`, `referral_landing_url`, `vsl_watched_at`, `scheduled_event_start`, `scheduled_event_url`.
- New migration: a `work_authorized boolean` column on applicants. Write it in the `submit_application` RPC and the apply/independent submit paths (`applications.functions.ts`).
- `priority` already exists as text: first confirm the values stored today, then constrain it to hot/warm/cold with a default, and add it to the `updateApplicant` validator and the `listApplicants` projection.
- Last contact: `logApplicantActivity` (or a small server fn) sets `last_contacted_at` from the quick actions.
- Stage buttons call the existing `moveToStage` path / `updateApplicantStage`; respect codebase gotcha #1 (closed/reopen writes).
- Tests: the priority sort/filter in `applicant-pipeline.test.ts`, and the next/previous stage resolution, including that closed stages are skipped.
