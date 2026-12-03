# AI Sales Coach improvements from this week's homework

## Goal
Make practice calls more realistic and closable, and make Call Coach catch the mistakes trainers keep pointing out. Applies to new calls only; past recordings and scores stay as they are.

## 1. Prospect behavior
- **Reluctant yield on Social Security and bank (Advanced):** after the agent gives about two calm explanations and ties it back to the beneficiary or the client's goal, the prospect concedes with a realistic hedge ("Fine... but nothing comes out today, right?") and gives the practice numbers. Rude, accusing or pushy handling still makes them dig in, and hanging up stays possible only after several badly handled objections.
- **Bridge lines when the client doesn't know their policy:** instead of repeating "I don't know" over and over, the prospect offers what a real senior would know (a monthly amount taken out, who sold it, roughly when) and asks "Is that not enough?", giving the agent a natural opening for the inflation / two-year pitch.
- **Ignore obvious mishearings:** when a word is clearly misheard (e.g. "branch" heard as "bridge"), the prospect answers the intended question instead of reacting to the wrong word.
- **Small trust cue on Advanced:** after Needs Analysis, once the agent has been patient, the prospect drops a short sign they're warming up ("You've been more patient than the last guy"), at most once per call.

## 2. Call Coach scoring
- **Blame-shift check:** in Needs Analysis, check whether the agent made clear the gap is not the client's fault (it's on the previous agent / the policy), in a helpful tone. Shows as a note in the scorecard.
- **Quote vs. solidification match:** compare the monthly amount and coverage agreed at the quote with what's confirmed at solidification; flag and deduct when they differ (like $54.50 turning into $80.25).
- Only grade these when the agent actually reached those parts, matching the existing "grade only performed sections" rule.

## 3. Quick restart
- Add a **Restart call** button during the first 45 seconds of a call. Using it ends the call without saving an attempt to the trainee's history, so early restarts stop cluttering homework lists.

## Technical details
- Prospect rules: `src/lib/prospect-rules.server.ts` and the prompt builder in `src/lib/elevenlabs-roleplay.server.ts`; extend `prospect-rules.test.ts` / `elevenlabs-roleplay.test.ts` with one test per new rule (yield threshold wording on Advanced, bridge-line rule, mishearing rule, single trust cue).
- Scoring: `src/lib/coach-scoring.ts` rubric prompt + deterministic quote/solidification amount comparison from the transcript where possible; tests in `coach-scoring.test.ts` (matching amounts = no flag, mismatched = flag, section not reached = not graded).
- Restart: `src/components/vantage/academy/voice-practice.tsx` shows the button while elapsed < 45s; a server action discards the in-progress attempt (owner-only, refuses after 45s or once linked to homework) so it never appears in history or counts toward anything.
- Update `mem://features/roleplay-behavior` and `mem://features/call-coach-grading` with the new rules.

## Not included
- No change to homework difficulty rules, the 30-minute cap, or past scores.
