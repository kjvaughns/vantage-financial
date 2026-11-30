# Let trainees change their submitted homework

## What changes for trainees
- They can keep recording as many roleplay attempts as they want, even after submitting homework for that day.
- While homework is waiting for review, each eligible attempt shows **Use this one instead**. Picking it replaces the submitted homework; the trainer then only sees the newest choice.
- The day card shows which attempt is currently submitted ("Submitted — attempt 3") and a short note: "You can swap this until your trainer reviews it."
- Once the trainer approves the day, swapping stops. If the trainer sends it back for a redo, they pick any attempt (old or new) as before.
- Same for the Thursday release call, which already allows repeat attempts.

## What changes for trainers
- The review queue shows one pending submission per trainee per day: the latest one. Replaced submissions disappear from the queue but stay in the trainee's history marked "Replaced".
- Trainer emails/alerts fire once per new submission as today; a swap does not send a second alert within the same pending window.

## Technical details
- Today the server blocks a second submission (`training.functions.ts` line ~202 "You already submitted this") and the database function `submit_training_roleplay` raises "A submission is already awaiting review". Both are removed.
- New migration: add `'replaced'` as an allowed `training_submissions.status` (verify the current status check first); update `submit_training_roleplay` so, inside the same transaction, any existing `submitted` row for that profile/day is set to `replaced`, its attempt's `submission_id` is cleared, then the new submission is inserted. Approved days still raise.
- Drive-link/file submissions (legacy path) get the same replace logic in the server function.
- `computeTrack`, the admin queue, learning profile and MCP training-status ignore `replaced` rows for state, and show them as history only.
- `voice-practice.tsx`: keep `canSubmit` true while state is `submitted`; button label "Use this one instead" when a submission exists; mark the currently submitted attempt.
- Add a test: submitting a second attempt while pending replaces the first; submitting after approval is rejected.
