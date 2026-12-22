# Advanced roleplay: earn the Social section through accurate Needs Analysis

## Goal
On Advanced, the applicant must correctly identify the prospect’s actual need before receiving the fictional Social Security number. If they request the number without doing that, the prospect refuses and actually ends the call—not another objection loop.

Beginner and Intermediate retain their existing behavior. Apply the Advanced rule to both homework and on-demand practice.

## Confirmed sources
- The current shared prospect rules permit Social cooperation after reassurance and require Advanced to yield after calm explanations tied to the beneficiary. They do not explicitly require an accurate Needs Analysis first.
- The published Monday knowledge check requires discovering existing coverage, the previous obstacle, the beneficiary, and reflecting the need back to confirm understanding.
- The detailed Needs Analysis Quiz PDF contains ten client situations, but no answer key. Use the project's saved, owner-approved Needs Analysis script rules to interpret those situations; do not invent a new answer key or use the trainee’s quiz score as proof of a correct live call.

## Implementation order

### 1. Define the correct need for each fictional prospect
Create a server-only rubric based on the quiz situations and approved script:
- Existing coverage: establish policy age before selecting the branch.
- Under two years: establish price and pursue the approved price-improvement path; if the quote cannot beat the price, use the approved additional-coverage transition.
- Older coverage: establish its purpose and apply the approved final-expense inflation or term-conversion pitch where the stored facts qualify.
- No personal coverage: establish burial, leaving money, or both; identify the beneficiary, why it matters, and what previously stopped them.
- Prepaid funeral, body donation, employer coverage and VA/VGLI: use the relevant approved rebuttal and uncover the remaining need, rather than accepting these as automatically sufficient protection.

Map the current scenario fields to these branches. Verify any uncovered boundary cases against approved training content before assigning an expected answer; do not invent rules for coverage amounts that fall between the saved thresholds.

### 2. Add an Advanced-only Social gate
Evaluate what the agent actually uncovered and explained against this call’s facts, not exact script wording.
- Correct: the agent identifies the applicable coverage problem, ties it to the prospect’s goal/beneficiary, and confirms their understanding. Existing sensitive-information objections still apply afterward.
- Incorrect or missing: the agent skips discovery, chooses the wrong branch, invents a need, or moves to Social without establishing it.
- Let the trainee clarify and correct their analysis during discovery. Do not hang up for an isolated early mistake.
- On the explicit request for Social digits, if the requirement is unmet, give one short in-character refusal and invoke the real end-call action immediately. Do not disclose any digits or offer another reassurance attempt.
- Asking whether the number is handy is not a request for the digits and does not trigger this hangup.
- Keep the rubric and quiz answers private. The prospect must not coach the trainee or reveal the expected answer during the call.

### 3. Remove conflicting instructions
Update the shared Social rules, Advanced reluctant-yield wording, final prompt priority and end-call description so none allows reassurance to override the requirement. Accurate Needs Analysis is necessary, not automatic permission to disclose: existing trust and Social-request handling remain relevant.

Preserve randomized storylines, rude/snappy Advanced delivery, fictional identity values, recordings, transcripts, homework submission rules and existing grading.

### 4. Verify the behavior
Add small tests for the rubric and the final composed instructions:
- Correct and incorrect existing-coverage branches.
- No-coverage discovery with and without beneficiary, motivation and previous obstacle.
- Relevant alternative-coverage rebuttals.
- Reassurance without accurate need cannot unlock Social.
- A corrected analysis can qualify before the number request.
- A readiness question does not trigger hangup.
- Beginner and Intermediate are unchanged.

Run the relevant roleplay and relay tests and check the latest build results. Exercise controlled Advanced calls with correct discovery and deliberately wrong/skipped discovery to confirm a real disconnect and no fictional digits on failure; if live calls cannot be checked, report that explicitly rather than claiming speech behavior is proven by prompt tests.

## Technical details
- Keep expected-need derivation and answer guidance server-only, alongside the existing prospect scenario/rules modules.
- Reuse the existing protected roleplay preparation, private ticket persona, prompt composition and end_call mechanism.
- Make the Needs Analysis requirement higher-priority than optional recording guidance and generic cooperation instructions.
- No database migration, new permissions, new provider or changes to quiz grading are planned.

## Acceptance criteria
An Advanced prospect never shares Social digits when the live Needs Analysis is inaccurate or missing. Requesting those digits in that state ends the actual call. Correct analysis still permits a challenging but closable call; the other difficulty modes and recording flow remain unchanged.
