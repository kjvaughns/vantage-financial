# Tougher Advanced client + hidden backstories

## Goal
Make the Advanced AI Sales Coach client a difficult, skeptical prospect who throws many objections (modeled on the VET Overcoming Objections call), and give every client a hidden personal backstory they open up about when the agent builds real rapport.

## 1. Advanced objection gauntlet
- Advanced clients are blunt, impatient and skeptical from the start ("Who gave you my number?", "I'm not buying anything over the phone").
- They raise objections throughout the call, not 2–4 total: trust, price, "I already have coverage", "talk to my wife/kids", "send it in the mail", "VA covers me", SSN and banking pushback.
- Each objection pattern follows the VET call: push back, test the agent, and concede only when the agent handles it with confidence, a clear explanation and steady tone.
- Weak or scripted-sounding handling makes them dig in harder; repeated fumbles lead them to try ending the call. A clean save moves the call forward.
- Beginner and Intermediate stay as they are. Official homework (Intermediate) is unaffected.

## 2. Hidden backstory for every client
- Each roleplay gets a randomized backstory kept off the lead sheet: past career, military branch/posting (veterans), a hobby or family anchor, and what they were doing when the phone rang.
- Clients start guarded. When the agent asks a genuine personal question (service, hometown, retirement, background noise), they share one short natural detail and warm up a little.
- Rapport softens tone but does not erase objections on Advanced; money, SSN and banking stay firm until handled well.
- Backstory stays consistent for the whole call and matches the client's age, gender and voice.

## 3. What stays the same
- Short phone-like replies, no volunteering facts, fake SSN/bank only when asked, American voices, 45-minute limit, grading and homework rules.

## Technical details
- `src/lib/prospect-rules.server.ts`: add difficulty-specific rule blocks; Advanced replaces the moderate 2–4 cap with a sustained-objection ruleset, concession criteria and fumble/hang-up behavior. Add a rapport rule that permits one short backstory detail only in response to a personal question (exception to "do not volunteer").
- `src/lib/roleplay-scenario.server.ts`: generate a server-only `backstory` (career, military detail, hobby/anchor, current setting) seeded with the scenario; include it in the private persona prompt only, never in the returned lead-sheet fields.
- Pull distilled objection patterns from the VET Overcoming Objections source's existing behavior guidance as the Advanced framework.
- Tests in `src/lib/elevenlabs-roleplay.test.ts`: Advanced prompt contains the gauntlet rules and Intermediate does not; backstory never appears in client-visible startup data.

## Open choice
- Default: Advanced client tries to end the call after about three badly handled objections in a row; otherwise stays on the line.
