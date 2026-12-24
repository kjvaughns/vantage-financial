# Natural Advanced openings
- [x] Let the agent finish the opener, raise one relevant concern at a time, and replace caricature opening lines while keeping Advanced challenging.
- [x] 64 focused tests passed, including all eight composed Advanced storylines, one-warning rules, grading and the Social Security need gate. Compilation clean; a new spoken ElevenLabs call was not exercised.

# Sale outcome labels
- [x] Store SALE or NO SALE from the client's actual decision during Call Coach scoring; quotes, callbacks and undecided clients are not sales.
- [x] Show the green/red label on practice history, agent recordings, call history, team coaching, submitted homework, trainer review cards and the full scorecard.
- [x] 26 focused tests passed; signed-in desktop/phone checks showed both labels without overflow, and real temporary scoring runs returned NO SALE for an undecided client and SALE for a completed application. Temporary calls were removed.

# Listened tone for Intro and Needs Analysis
- [x] Add concrete voice-improvement advice and quoted tone praise/corrections to the main call explanation; 14 focused tests passed and compilation clean. Real calls were not re-scored.
- [x] Listen to KJ's three model calls and save a tone benchmark with emotion tags (editable under Gold Standard > Scoring).
- [x] Score Tonality by listening to each recording's Intro and Needs Analysis only, with a words-only fallback.
- [x] Show the tagged voice moments under Tonality on the scorecard.
- [x] 310 tests passed; a temporary copy of a real practice call was scored end to end in the signed-in preview (voice moments shown on desktop and phone, benchmark visible under Gold Standard) and then removed. KJ's own call scored 9/10 for both sections against the benchmark. Existing scorecards are unchanged until re-analyzed.
# Completed roleplay recovery
# Stricter Advanced intros and scoring
- [x] Tighten opening objections, varied emotions and one-warning hangups on Advanced only.
- [x] Grade Advanced intros by actual handling and permission, preserving Gold Standard and unattempted sections.
- [x] 302 tests passed; fictional weak opener scored 1/10 with quoted corrections and unattempted sections ungraded. Compilation clean; existing calls unchanged. A new spoken call and audible warning/hangup were not exercised.
# Application date of birth and referral
- [x] Split ages 36+ by license answer: licensed agency self-launch, unlicensed licensing course; neither sees interview times.
- [x] Verify both destinations and the license-answer requirement on desktop and phone; 38 tests passed, both 36+ paths hide interviews, and age-35 applicants retain the normal form.
- [x] Replace the Launchpad destination with the agency self-launch signup link, retaining the confirmed 36-and-older cutoff.
- [x] Verify the agency self-launch redirect on desktop/phone and retain the age-35 normal form; birth-date tests passed. InsuraCloud's public signup form initializes empty fields and has no supported prefill; autofill requires a change on InsuraCloud and is not implemented.
- [x] Add and save Date of birth beside State on the agent application.
- [x] Route applicants aged 36 and older to InsuraCloud without showing interview times.
- [x] Verify birth-date validation and application behavior: 35 tests passed; phone/desktop age-36 redirect and age-35 normal form checked without creating applicants or bookings.

- [x] Wait up to 20 seconds for provider history and recheck delayed hangups during saving; genuine disconnects remain practice-only.
- [x] Recover Noel's two completed calls; both scorecards show 81/100 in the signed-in portal. The revised Wednesday Intermediate rule now accepts their difficulty.
- [x] 21 focused tests passed; latest app compilation clean. A new 20-minute live call was not exercised.

# Homework difficulty
- [x] Original Wednesday Advanced rule implemented, then superseded by the revised day-specific requirements below; prior history is preserved.
- [x] Match trainee defaults, eligible attempts and trainer guidance to each day.
- [x] 17 focused tests passed; live database day rules and signed-in Wednesday/Thursday Advanced defaults verified, with Tuesday unchanged and no browser errors.
- Full new-recording submission was not exercised; existing homework history remains unchanged.

# Roleplay difficulty progression
- [x] Move former Intermediate behavior to Beginner and former Advanced behavior to Intermediate.
- [x] Add almost-unclosable Advanced personalities and actual provider hangups.
- [x] 46 focused tests passed; two signed-in Advanced calls connected and hung up automatically, recording retained and latest attempt entered grading with no browser errors.

# Revised homework difficulty
- [x] Set Monday Beginner, Tuesday/Wednesday Intermediate, and release-only Advanced across choices, preparation, and submission checks.
- [x] Explain ineligible recordings and preserve on-demand practice and existing submissions.
- [x] 19 focused tests passed; live database function definitions and all four signed-in day choices verified, with all three on-demand choices and no browser errors.
- A new recorded-call submission was not exercised; existing submissions were left unchanged.

# Minimum homework difficulty clarification
- [x] Allow Monday all difficulties, Tuesday/Wednesday Intermediate or Advanced, release Advanced only across UI and submission paths.
- [x] 20 focused tests passed; database guards updated and verified; signed-in desktop/phone choices and Advanced selection checked for every day with no browser errors or horizontal overflow.
- [x] Existing Monday Intermediate recording can be chosen and its homework submission button is enabled; rejection explanations and practice-only restrictions remain intact.
- No homework was sent and no new live call was created during verification; existing submissions remain unchanged.

# Homework submission mode visibility
- [x] Show the difficulty mode (Beginner / Intermediate / Advanced) each submitted homework recording was made in on the trainer's review card, the reviewed-history cards, and the trainee's own waiting-for-review list.
- [x] 9 focused tests passed; signed-in Training Admin verified Monday Intermediate and Wednesday Advanced labels with no browser errors.
- Submissions made before mode tracking (Drive-link uploads, including every existing release call) have no stored mode and deliberately show none rather than a guessed one.

# Contracting terminated status and refresh
- [x] Authorized leaders and admins can mark an agent's carrier terminated, preserving team-only permissions and the contract record.
- [x] Team Coverage now refreshes automatically every 30 seconds, on window focus, and through a Refresh button.
- [x] Five focused tests passed; signed-in admin verification confirmed imported carrier data, terminated status persistence after refresh, retained writing number, and no browser errors without changing a real agent's contract.

# Advanced Needs Analysis Social gate
- [x] Derive private expectations from the Needs Analysis drill’s actual correct need/pivot answers.
- [x] Require accurate discovery before Advanced Social digits; align shared instructions and real end-call action.
- [x] Rubric, composed prompt and relay checks passed; signed-in Advanced selection verified. Spoken correct/incorrect discovery calls were not exercised, so actual audible hangup behavior remains unverified.

# Plain-language post-call coaching
- [x] Add encouraging, quote-backed “What you did right” and “What you did wrong” bullets for every processed call, including closes, without changing scores or prospect behavior.
- [x] Display readable bullet lists on the scorecard; 288 tests passed, a closed sample call generated praise and corrections, and desktop/phone scorecards were checked with sample feedback. Existing calls were not re-scored.

# Cheaper call scoring
- [x] Reorder scorecard requests so the shared reference text is reused between calls.
- [x] Score practice calls automatically only at 5+ minutes; shorter ones show Not scored with Score this call.
- [x] Side-by-side test on 7 past calls: the mid-priced AI stayed close to the current one and is now used; the lightest one scored a full call 18 points too high and was rejected.
- [x] Signed-in check of Not scored, Score this call (scorecard page and recordings list, desktop and phone) and two full scoring runs at 0.10 to 0.12 credits each.
- The Training Hub practice list and a brand-new live call were not exercised (voice minutes are used up until Jan 2).
