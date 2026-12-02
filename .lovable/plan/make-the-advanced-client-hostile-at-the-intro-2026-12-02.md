# Make the Advanced client hostile at the intro

## Goal
On Advanced, the client opens rude and dismissive and keeps brushing the agent off ("I'm not interested", "I'm good", "Stop calling me", "Take me off your list", "How'd you get this number?"). They loosen up only after the agent gets through the brush-offs with a confident, calm and clear intro. Beginner and Intermediate stay as they are.

## What's making it too nice today
- The shared opening rule gives Advanced only "two or three" curt pushbacks, then says to warm up and "do not stay hostile once the caller handles it well."
- The final line of every call's instructions says "cooperate after reasonable reassurance." It applies to every difficulty and overrides the Advanced rules.
- Advanced clients still draw from the same mild personalities and intro reactions as everyone else ("Warm but cautious", "Confused"), so many start out soft.

## Changes
1. **Advanced intro brush-off block.** Add a new block for Advanced only:
   - The first 4–6 replies are short brush-offs, often repeated or stacked, sometimes cutting the agent off mid-sentence ("I'm not interested." / "I said I'm good." / "Stop calling me, man." / "Y'all call every day." / "Take me off the list.").
   - The client must not answer intro or fact-finding questions until the agent has handled at least two brush-offs well.
   - If the agent's intro is weak, the client threatens to hang up early. A long, scripted or apologetic intro counts as weak.
   - Profanity stays mild: rude and impatient, but no slurs or heavy cursing.
2. **Remove the conflicts for Advanced.** Change the opening rule and the final priority line so "cooperate after reasonable reassurance" and the two-objection cap apply only to Beginner and Intermediate. Advanced follows the Advanced gauntlet, and cooperates only after confident handling.
3. **Hostile character pools for Advanced.** Advanced clients draw from harsher personalities and intro reactions, such as "Irritated: gets calls daily and wants them to stop", "Hostile: assumes it's a scam" or "Dismissive: 'I'm good' on repeat". Beginner and Intermediate keep the current pools.
4. **Tests.** Check that:
   - Advanced instructions include the brush-off block.
   - Advanced instructions don't include the "cooperate after reasonable reassurance" line.
   - Advanced clients always get a hostile intro reaction.
   - Beginner and Intermediate instructions are unchanged.

## Unchanged
Voices, short replies, the fictional SSN and bank details, hidden backstories and the rapport rules, the hang-up after repeated fumbles, Call Coach grading, and homework difficulty.

## Technical details
- `src/lib/prospect-rules.server.ts`: add an `ADVANCED INTRO` block next to `ADVANCED GAUNTLET`, and scope the OPENING PUSHBACK "do not stay hostile" clause to Beginner and Intermediate.
- `src/lib/elevenlabs-roleplay.server.ts`: make the FINAL PRIORITY line depend on difficulty in `elevenProspectPrompt(scenario)`.
- `src/lib/roleplay-scenario.server.ts`: choose the `personality` and `introReaction` pools by difficulty.
- `src/lib/elevenlabs-roleplay.test.ts`: add the tests above.
