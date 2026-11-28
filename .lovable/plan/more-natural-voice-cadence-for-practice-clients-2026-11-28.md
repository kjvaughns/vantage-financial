# More natural voice cadence for practice clients

## What changes for you
Each roleplay client will sound less flat: their pace and tone will vary within the call (a pause before an unsure answer, a faster reply when something is easy, slowing down when confused or wary), and different clients will have different baseline personalities in their voice — a slow, soft-spoken 80-year-old versus a quicker, blunter 66-year-old.

## Steps
1. Give each fictional client a "speaking style" chosen at random when the roleplay starts (for example: slow and gentle, steady and matter-of-fact, quick and a little impatient, warm and chatty-but-brief). It matches their age and personality and stays the same for the whole call.
2. Tune each voice's delivery per style: speaking speed and how expressive vs. steady the voice is, so tone actually varies instead of staying monotone. Speed stays in a natural range so it never sounds rushed or robotic.
3. Switch the voices to the more expressive voice engine that still responds fast enough for live calls.
4. Teach the client to speak like a real person on the phone: occasional "um", "well...", short pauses with "..." before unsure answers, trailing off when confused, an occasional restart mid-sentence. Kept light so replies stay short and only answer what you asked (existing rules unchanged).
5. Live-test a few calls with different clients to confirm audible differences in pace and tone, and that connecting, the ding, and recordings still work.

## Not changing
American voices, who the client is, short answer rules, scoring and homework rules.

## Technical details
- `src/lib/elevenlabs-roleplay.server.ts`: allow `tts.speed`, `tts.stability`, `tts.similarity_boost` overrides in `platform_settings.overrides`; send per-scenario values in `prospectInitiation`; move `model_id` to `eleven_turbo_v2_5` (or flash v2.5) and PATCH the existing shared agent's tts config too.
- `src/lib/roleplay-scenario.server.ts`: add `speakingStyle` to the scenario (server-side), mapped to speed ~0.9–1.1 and stability ~0.3–0.55.
- `src/lib/prospect-rules.server.ts`: add light disfluency/pause guidance tied to the style.
- Tests: style stays within safe ranges and overrides reach the initiation payload.
