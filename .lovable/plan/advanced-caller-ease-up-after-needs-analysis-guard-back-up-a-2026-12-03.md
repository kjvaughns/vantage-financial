# Advanced caller: ease up AFTER Needs Analysis, guard back up at Social and Bank, then budge

## Goal
On Advanced, the caller stays tough through the opening and through Needs Analysis. Once Needs Analysis is finished (health, family, coverage and motivation all covered, and the agent moves on to the quote), the caller relaxes noticeably. At the Social Security and bank requests the guard goes back up with real objections. But a strong agent can always get them to agree. They are never a wall that won't move.

## Call arc on Advanced
```text
Opening        -> hostile/confused, lots of pushback (as today)
Needs Analysis -> still guarded: short, skeptical answers, some pushback
After NA       -> eases up clearly: friendlier, listens to the quote, fewer pushbacks
Social Security-> guard back up: 2-3 real concerns (phone privacy, why needed, scams)
Banking        -> guard back up: 2-3 real concerns (mailed bill, no checking over phone, draft date)
Resolution     -> after solid, calm explanations: agrees and gives the practice numbers
```

## What changes
1. **Trust timing on Advanced:** the caller does not warm up during Needs Analysis. Real easing starts only after Needs Analysis is complete and the agent has earned it with calm, clear handling.
2. **Social Security on Advanced:** up to 3 separate concerns. Once each one is answered well (why the carrier needs it, identity and fraud check, nothing gets charged today), the caller must agree. The old line saying Advanced "is never obliged to agree" is removed.
3. **Banking on Advanced:** same idea, up to 3 concerns. After a good explanation (draft only once approved, choose your draft date, nothing charged today), the caller must agree. "May refuse indefinitely" is removed.
4. **Hanging up stays possible**, but only after repeated poorly handled objections (rude, pushy, unclear, or skipping explanations). It is no longer a stand-in for "refuse forever".
5. Beginner and Intermediate stay the same. They already agree after reasonable reassurance.

## Not included (unless you want them)
The other realism ideas, such as household noises, "let me grab my glasses or checkbook", "slow down" reactions and asking to repeat things, are not part of this plan. They can be added in a separate step.

## Technical details
- `src/lib/prospect-rules.server.ts`:
  - SOCIAL SECURITY TRIGGER: replace "Advanced may continue refusing or end the call… Advanced is never obliged to agree" with: Advanced permits at most THREE distinct concerns; after each is acknowledged and explained, agree and give the stored fictional SSN; end_call only after repeated badly handled concerns.
  - BANKING TRIGGER: replace "Advanced may refuse indefinitely or hang up" with the same capped-concerns-then-agree rule.
  - Cooperation paragraph: extend "On Beginner/Intermediate, once you agree…" to all difficulties once the sensitive concerns are resolved.
  - `DIFFICULTY_BEHAVIOR.advanced`: add a phase rule: stay guarded through Needs Analysis; ease up only after Needs Analysis is complete and the move to pricing starts; raise objections again at SSN and banking; stay closable.
- Update the roleplay-behavior memory with: "Advanced eases up after Needs Analysis (not during), objects again at SSN and bank, and must budge after good handling."
- Applies to new calls only. Verify by checking the built prompt text in a small test that asserts the Advanced rules no longer allow refusing forever.
