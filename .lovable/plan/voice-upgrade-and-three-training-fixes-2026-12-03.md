# Voice upgrade and three training fixes

## 1. Upgrade the practice caller's voice to Eleven v4 Turbo
- Switch the AI prospect's voice model from v3 Conversational to Eleven v4 Turbo for all new roleplay calls.
- First step: confirm ElevenLabs accepts the new model on this account. If it rejects it, keep the current voice so calls never break, and report back.
- Keep the same American voices, laughter rules and 30-minute cap.

## 2. Training Hub offers only difficulties that count
- Monday: Beginner, Intermediate, Advanced. Tuesday/Wednesday: Intermediate, Advanced. Release: Advanced only. On-demand practice: all three.
- The difficulty picker, call setup, homework submission and the database checks all read the same rule, so a call started at an offered difficulty can always be submitted.

## 3. Call Coach grades against the real assignment
- Scorecards decide which sections were expected from the training day the call belongs to, not from its title.
- Monday/Tuesday scorecards stop flagging sections that weren't assigned.
- On-demand practice calls get no homework warnings at all; sections are still graded only when performed.

## 4. Recordings stay with the call they came from
- Each recording is tied to the attempt that produced it. A recording finishing late after Restart call saves to the old (discarded) attempt or is dropped, never to the new call.

## Technical details
- `src/lib/elevenlabs-roleplay.server.ts`: `PROSPECT_TTS_MODEL = "eleven_v4_turbo"`; existing agent PATCH applies it; fallback to `eleven_v3_conversational` on provider rejection.
- `src/lib/roleplay.ts` helpers + migration updating `submit_training_roleplay_versions` and the insert guard so SQL matches; portal receives allowed choices from the server.
- `src/lib/coach-scoring.ts` `runScoring`: select expected sections from the linked roleplay attempt's training day; skip homework expectations when `practice_only`.
- `voice-practice.tsx`: bind recorder `onstop` callback to its attempt id.
- Tests: day minimum accept/reject per day, Monday/Tuesday/on-demand expectations, delayed recorder stop after restart.
