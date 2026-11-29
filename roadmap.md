# Roadmap

- [x] Refresh the portal shell with Agent Cloud-inspired typography, layered surfaces, clearer navigation, Tasks access, and working Ctrl/⌘K page search
- [x] Redesign the main dashboard around concise metrics, recruiting links, quick actions, pipeline activity, upcoming interviews/tasks, follow-ups, and onboarding progress without changing workflows or permissions
- [x] Verify the portal redesign on desktop and mobile: no overflow or console errors, search and quick-action navigation, recruiting-link copy, light/dark themes, 72/248px sidebar states, and signed-in Training Admin access; build passes

- [x] Align Training Admin content editing and homework review with live lessons, quizzes, automatic recordings, selected submissions, and shared training links; signed-in lesson save/read-back, quiz editing, existing trainee review and mobile layout verified; approval and release rules preserved

- [x] Replace outdated Voice Memos/Google Drive homework instructions with live lessons, quiz-gated automatic roleplay recordings, multiple attempts, and selected-attempt homework submission; signed-in Training Hub wording, release submission area, mobile layout and 20 regression tests verified

- [x] Fix intermittent voice startup timeout by retaining early socket metadata across open/upgrade; add one quiet speaker-only ding on confirmed connection for on-demand and daily/release practice. Three signed-in calls connected in 6.5–8.6 seconds, stayed live and saved/read back; cue verified once each, no metadata warnings; access and prior records unchanged

- [x] Correct over-answering with short question-scoped replies and private partial coverage recall; two signed-in spoken calls answer briefly, covered client admits unknown policy type, acknowledgments do not trigger disclosure, saved history reads back; 34 tests pass, one startup timeout retried successfully; grading unchanged

- [x] Analyze all 17 published recorded presentations and opt them into client learning; all saved guidance ready, draft TEST excluded
- [x] Improve short natural client responses and balanced learning from every recording without changing grading; live session confirms 17-source private guidance, natural acknowledgments, spoken ending and saved readback; 35 tests pass and synthetic verification removed

- [x] Fix premature voice heartbeat timeout and handle pre-metadata provider pings server-side; two signed-in spoken calls stay live beyond 35 seconds and save/read back without voice warnings; 30 regression tests pass

- [x] Apply the uploaded veteran customer rules to live roleplay, consistent private scenarios and explicit spoken ending; retain existing Gold Standard grading
- [x] Verify live SSN/banking trigger timing, immediate cooperation after reassurance, stable fictional numbers and spoken ending; saved attempts read back after reload, 39 regression tests pass and three synthetic calls/recordings removed

- [x] Replace British prospect voices and match voice gender to each generated fictional client; use mature American male voice for older men
- [x] Show randomized fictional name, email, phone, address/state/ZIP and birth date when roleplay starts without revealing hidden objections or grading guidance
- [x] Verify sequential male/female live calls confirming the displayed name and birth date, actual American voice overrides, randomized details and mobile layout; 32 regression tests pass; remove synthetic calls and recordings

- [x] Add on-demand AI practice independent of daily homework and quiz/onboarding gates for active signed-in users
- [x] Add personal profile training overview with course lesson completion, homework/quiz scores and recording/attempt history
- [x] Verify signed-in course/quiz progress, live on-demand conversation, persisted score and recording playback/seek, scorecard navigation and mobile layout; 40 regression tests pass; synthetic test call removed; official homework gates preserved

- [x] Add default-on Sales Coach learning toggle for new Academy recorded presentations; existing recordings remain off until selected
- [x] Derive de-identified prospect behavior from opted-in transcripts and inject into ElevenLabs roleplay without changing grading
- [x] Verify real upload/transcription/learning, saved on/off toggle, learning-backed ElevenLabs session and private guidance snapshot, opt-out exclusion and mobile layout; 29 tests pass; temporary recording and practice calls removed

- [x] Switch live prospect roleplay to linked ElevenLabs while retaining private scenarios, mixed recordings and existing grading
- [x] Verify ElevenLabs session, two-way spoken exchange, stored transcript, recording playback after reload and mobile layout; 30 regression tests pass; temporary test calls removed

- [x] Academy Phase 2: implement authenticated live AI prospect roleplay with randomized Veteran/Final Expense scenarios and difficulty
- [x] Implement mixed-voice recording, transcript persistence and practice history linked to existing Gold Standard Call Coach
- [x] Implement owner-selected Intermediate attempts for homework with existing quiz/onboarding gates and trainer release authority
- [x] Verify two-way conversation and recording save/readback — ElevenLabs spoken test and reloaded playback verified
- [ ] Verify actual selected attempt submission after a full graded training call — short synthetic verification call was not submitted as homework
- [x] Verify 27 rule tests and build; signed-in practice controls render and failed startup remains on practice page with error

- [x] Academy Phase 1: reorganize Training Hub into Getting Started, Sales Training and Resources
- [x] Add private timestamped lesson notes and saved lesson progress
- [x] Add daily knowledge checks, 80% passing, unlimited retakes and admin question editing
- [x] Verify signed-in notes, quiz feedback and homework gating; preserve existing training/release approvals (16 tests pass; first Closer Course video plays; notes save/reload/seek; editor opens; mobile has no overflow; test quiz attempts removed)
- [ ] Connect daily lesson video links — existing Monday–Thursday days have no saved videos; prerequisite Closer Course videos remain available in Getting Started

- [x] Rename Jordan Thompson to Placid Ajoku and synchronize default name-based referral links on future profile changes
- [x] Verify saved name/link with database regression checks and signed-in Users list; new applicant and agent-invitation links resolve to Placid

- [x] Fix admin contracting-link updates; Jordan's save verified and original assignment restored
- [x] Correct manual agent invitations to use one applicant-linked invitation with recruiter attribution; 11 tests passed and Jordan's Add Agent form opens (no new recipient emailed)

- [x] Add Sarah contact card and personalized text/contact download actions to applicant and agent dashboards
- [x] Introduce Sarah in applicant and welcome emails while preserving single-link onboarding invitations
- [x] Add editable exam format and pipeline licensing badges; expose exam updates and agent license details to OAuth MCP
- [x] Verify support actions, licensing validation, and MCP manifest (7 tests passed; signed-in support actions and unchanged exam detail save/read-back verified; external assistant connection not tested)

- [x] Fix onboarding buttons to open selected playbook, course, and recording; destination tests pass and signed-in admin preview opens the actual playbook and Closer Course (active trainee checklist not tested)

- [x] Add persistent manual applicant uplines and scoped organization moves
- [x] Verify super-admin saved assignments through the UI; leader scope and cycle prevention through permission tests and database checks

- [x] Correct applicant upline to the nearest qualifying leader and align AgentLink ownership
- [x] Verify Benjamin → Jaden → Pranav → KJ resolves to Pranav and test hierarchy edge cases

- [x] Automatically show New badges for company content and expire after seven days
- [x] Verify seven-day expiry rules and signed-in badge display

- [x] Replace daily homework uploads with Google Drive recording links and separate-device recording instructions
- [x] Verify homework link validation and signed-in training form (real recording submission not performed)

- [x] Tailor Builder and Owner qualification copy
- [x] Add conditional agency application questions and validation
- [x] Store and display path-specific agency answers
- [x] Add path-specific summaries to recruiter and Discord alerts and call notes
- [x] Verify both paths and the portal presentation- [x] Training Hub redesign + AI Call Coach (Gold Standard scripts imported)

- [x] Dialer Support: agent request page, two-way Google Sheet sync, admin list, daily 8 AM Central digest to dialer support (sheet sync verified; a real agent submission and email send were not tested)

- [x] Add secure leader Cal.com settings and super-admin profile editing
- [x] Route referral/team availability, applications and rescheduling to the resolved leader calendar
- [x] Verify permissions, calendar payloads, signed-in connection test/save/read-back/disconnect, admin profile editing, and mobile layout
- [ ] Verify a real booking/reschedule on another leader calendar — blocked until that leader connects their Cal.com account; no live applicant booking created during testing
