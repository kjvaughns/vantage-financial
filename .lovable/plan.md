# Harder Advanced intro + interruptions

## What changes (Advanced only)
1. Tougher opening: for the first 5–8 replies the caller is cold, suspicious and gives short brush-offs ("Who is this?", "Not interested.", "I'm busy."). They don't warm up from small talk or a good first line. They need a clear reason for the call and proof it's legit before they'll start Needs Analysis.
2. Cutting the agent off: the caller sometimes interrupts mid-sentence. This happens most during the intro and long explanations, and less once trust builds after Needs Analysis.
3. Brushing the agent off a little: the caller sometimes ignores what the agent just said and goes back to their own worry ("Yeah, yeah—but how'd you get my number?"). At most about one in four replies, so the call can still move forward.

## What stays the same
- The caller stays guarded through Needs Analysis and eases up afterward.
- They give in at Social Security and banking after about two calm explanations.
- Pushy or accusing agents still make them dig in. A well-handled call can still close.
- The hang-up rules, laughter and Beginner/Intermediate callers don't change.

## Technical details
- Add an ADVANCED INTRO block and interruption/brush-off rules to the `advanced` string in `src/lib/prospect-rules.server.ts`. Then turn on interruptions for Advanced calls: check that the ElevenLabs session can be interrupted and turn-taking is fast.
- Extend `src/lib/prospect-rules.test.ts`: the Advanced text includes the intro, interruptions and the brush-off limit, and the existing yield rules are still there.
- Update the roleplay behavior memory.
