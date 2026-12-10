# Applicants page improvements

Changes to the Applicants page, done in this order. Each step ships and works on its own.

## 1. Pipeline board
- **Move cards between stages**: drag a card to another column, or use small back/forward arrows on each card (the arrows also work on phones). The move saves right away and the card stays put after a refresh.
- **Outcome columns**: add **Hired – Independent** and **Not Hired / Declined** columns at the end of the board, hidden by default behind a "Show closed" toggle.
- **Same filters as the list**: search, license status, recruiter and applicant type also filter the board.

## 2. Summary bar
Clickable counts across the top: **Active in pipeline**, **Interviews scheduled**, **Pre-licensing stalled** (no follow-up in 7+ days), **Waiting on contracting link**, **Independent hires**. Clicking one filters the list; clicking again clears it.

## 3. Time in stage
Each row and card shows "In <stage> for N days": amber after 7 days, red after 14.

## 4. Quick actions and sorting
- Call, text and email icons on each row, without opening the applicant.
- Sort by clicking the Applied, Last active, Follow-up due and Recruiter headers.
- Small "36+ / Independent" tag on rows routed to InsuraCloud. It shows the tag only, never the age.

## 5. Export and bulk actions
- **Export CSV** downloads the currently filtered list: name, email, phone, state, recruiter, license, stage and applied date.
- Checkboxes let you move several applicants to one stage or reassign their recruiter in one step. Choosing Independent or Declined in bulk asks for confirmation first, and the independent welcome email still goes out once per person.

## Technical details
- Most work happens in `src/routes/_authenticated/portal/applicants/index.tsx`. `PipelineView` (currently click-to-open only, active stages only) gets move handlers that reuse the existing `moveToStage`, so declined and independent statuses take the same server path and send the same emails.
- Filters, sort, summary chip and the "show closed" toggle live in URL search params.
- Drag and drop uses `@dnd-kit/core` with keyboard support. Arrow buttons are the mobile fallback.
- Time in stage needs a stage-entered timestamp: either use the latest stage-change timeline entry or add a `stage_entered_at` column set by a trigger. Check which data exists first.
- Bulk actions call one server function that checks access to each applicant under RLS and loops through the stage engine, so no checks are skipped.
- CSV is built in the browser from the filtered rows, with no server export.
- Tests cover stall/aging thresholds, summary counts and bulk-move rules.

## Optional ideas
- Saved filter views per recruiter.
