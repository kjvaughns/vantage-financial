# Cut the cost of scoring practice calls

## What the numbers show today

- Last 7 days: 170 written scorecards cost about 212 credits, roughly 1.25 credits each. Voice listening cost 3 credits in total.
- Each scorecard sends about 22,000 words-worth of reference material (your scripts and model calls) plus the agent's call. The AI is supposed to remember that reference material between calls and charge a tenth of the price for it. It almost never does: a remembered call costs about 0.47 credits, a non-remembered one about 1.5.
- I compared two real scoring requests. The reference material was identical in both, but a small per-call note (homework expectations, Advanced rules) sits in front of it, so the AI treats every call as brand new.
- In the last 14 days, 199 practice calls were scored. 107 were under 2 minutes, 47 were 2 to 5 minutes, and only 45 ran 5 minutes or longer. No call under 5 minutes reached the close. Only 9 were turned in as homework.

## Step 1: Stop paying full price for the reference material

- Reorder what is sent so the part that never changes (scripts, model calls, grading rules) comes first and the per-call notes and the agent's call come last.
- Always send scripts and model calls in the same order.
- Check on real calls that back-to-back scorecards now show the lower price. If the AI still forgets after a few quiet minutes, that is a limit of this AI and Step 2 covers it.
- Grading rules, wording and scores stay the same.

Expected result: about 0.5 credits per scorecard instead of 1.25 when calls come close together.

## Step 2: Try a cheaper AI for the written scorecard, side by side first

- Re-score 8 past calls (a mix of hang-ups in the intro, mid-length calls and full closes, Beginner through Advanced) with two cheaper options and put the results next to the current scorecards. Nothing saved in the app changes during this test.
- Candidates and rough cost for a typical call:
  - Current AI: about 1.25 credits (0.5 with Step 1 working)
  - Mid-priced option: about 0.13 credits
  - The lightweight one already used for voice listening: about 0.10 credits
- Compare: scores within about 1 point per section, quotes are real, hang-up and Advanced intro rules still applied, feedback still in simple language.
- I'll show you the comparison and switch to the cheapest one that holds up. If neither does, the current AI stays and Step 1 and Step 3 carry the savings.

## Step 3: Only score calls that are worth scoring

- A practice call is scored automatically only when it ran 5 minutes or longer. Based on the last two weeks this is the same as "full presentations", since nothing shorter reached the close, and it needs no extra AI check to decide.
- Shorter calls are still saved with their recording and transcript, and can still be starred and renamed. They show "Not scored (under 5 minutes)" with a **Score this call** button, so an agent or leader can still get feedback on a short call they care about.
- Any call turned in as homework is always scored, whatever its length.
- Uploaded calls and Drive links in Call Coach are scored as they are today.
- Short calls that are not scored also skip the voice listening step.

Expected result: about three out of four scorecards no longer run. Together with Steps 1 and 2, a week like the last one drops from about 212 credits to somewhere between 5 and 25.

## What stays the same

- Roleplay behavior, difficulty rules, the Advanced intro and Social Security rules.
- What you did right / what you did wrong feedback, quotes and tone advice.
- Scores on calls already scored.
- ElevenLabs usage for the live call itself. This plan does not reduce that.

## Checks before finishing

- Tests for the new rule: 4:59 is not scored, 5:00 is, homework is always scored, **Score this call** works once and does not double-score.
- A real short call and a real long call run through the app in the preview, on desktop and phone.
- The AI usage log read again afterwards to confirm the new cost per scorecard.

## Optional ideas

- Shorten the model-call text sent with each scorecard (currently the largest part). Only worth doing if the side-by-side test shows scores do not move.
- A daily cap on **Score this call** per agent.

## Technical details

- `src/lib/coach.server.ts`: move the static rules and Gold Standard into a stable leading block; move `expectedPillars`, `ADVANCED_INTRO_GRADING` and the transcript to the end. Confirmed from request logs `01a2a73f-7e75…` and `01a2a737-87d8…`: instructions diverge at character 1,355 while 71,026 characters of input are identical. Pricing for `openai/gpt-6-astra`: input 0.00004, cache read 0.000004, cache write 0.00005, output 0.0002 credits per token.
- `src/lib/coach.functions.ts` `runScoring`: add a deterministic `order` to the `coach_reference_scripts` and `coach_reference_calls` reads (the calls read is `limit(3)` with no order).
- Model test: a throwaway script outside the project calling `scoreCall` with a model override against `google/gemini-3.8-flash` and `openai/gpt-6.1-terra`; then make the model a single constant, regenerate gateway types, keep 402/429 handling and the structured output contract for the chosen surface.
- Gating: `finalize_training_roleplay` currently inserts every review as `queued`. Add a non-scoring review status for `voice_practice` reviews whose attempt `duration_seconds` is under 300 (migration, with the status check updated if one exists), set in the same function so the rule lives in one place. Polling already ignores statuses other than queued/transcribing/scoring/analyzing.
- **Score this call**: a caller-scoped server function that flips that status to `queued` with a status-guarded update; `submitHomework` does the same for an attempt it accepts. Leaders reach it through existing RLS on `call_reviews`.
- UI: history rows in `voice-practice.tsx`, `learning-history.tsx` and the scorecard page show the not-scored state and the button; "calls scored" counts already filter on `status = done`.
- Threshold rule in a browser-safe helper with a unit test; record the rule in project memory and one line in `src/lib/AGENTS.md`.
