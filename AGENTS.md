<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

- Keep the applicant email catalog in `src/lib/email/catalog.ts` as the live delivery source, because the older JSX email templates are not used by the current dispatcher.
- Keep primary support contact data and text/contact-download generation in the browser-safe support module; catalog-driven email support blocks must honor single-link invitation restrictions.
- Validate applicant exam fields through the shared browser-safe schema for portal and OAuth MCP writes; MCP exam updates remain caller-scoped and do not implicitly trigger stage changes or emails.
- Resolve onboarding content buttons through the browser-safe onboarding-target helper and caller-visible content catalogs; selected resources/courses/recordings open their detail pages, including the legacy Closer Course Academy link, without changing completion rules.
- Reschedule applicant interviews through a confirmation-token page and Cal.com booking UID, because creating a second booking would leave the original calendar event active.
- Keep AgentLink contracting URLs upline-owned and assign exactly one active link per agent; never restore a universal contracting URL.
- Resolve applicant uplines centrally through the database assignment trigger into assigned_manager_id and use that same resolved leader for AgentLink options and onboarding, preserving referral columns; this keeps public, manual, MCP, and recruiter-edit paths consistent. A user_roles trigger re-resolves automatic uplines (and clears stale AgentLink assignments) whenever someone gains or loses a leader/manager/admin role, so role changes alone re-route contracting to the new leader's link.
- Persist manual applicant uplines separately from automatic defaults; hierarchy edits use a service-only database action validating actor roles, organization scope and loops, because direct profile writes must retain structural guards.
- In admin user lists, authorize the caller before using the server admin client for service-only upline resolution; keep ordinary list reads caller-scoped and surface query errors rather than returning empty lists.
- Onboarding invitation creation uses the service-only RPC only after a caller-scoped applicant access check; keep its database permissions restricted so invitation tokens cannot be minted for inaccessible applicants.
- Resolve applicant organization scope through the shared applicant-scope helper: database-verified admins include unassigned company leads, other users retain hierarchy filtering, and query errors must never masquerade as empty lists; all reads remain RLS-scoped.
- Keep agency applications on two active paths (`builder` and `owner`); retain `launch_pad` only as a readable legacy value so historical records remain intact.
- Keep HyperAgent/external-assistant MCP tools in src/lib/mcp (OAuth, caller-scoped client) and verify RLS access before any privileged stage-engine call, so external agents never exceed the signed-in user's permissions.
- Gate training days on onboarding completion (or a logged manual unlock) via `computeTrack`; once unlocked every day (including release, which accepts repeat attempts) is open at once in src/lib/training.functions.ts; release passes move the applicant to Active Agent through the stage engine, so progress stays on one record.
- Keep homework link validation in the browser-safe training-homework module and enforce it on submission server-side; preserve existing file submissions for historical review.
- Derive content novelty from creation timestamps through the shared new-content helper and expiring badge component, never the legacy manual is_new flag; navigation reads only caller-visible published content.
- Score Call Coach reviews only against the stored Gold Standard (coach_reference_scripts + active reference calls) and advance processing via client polling in src/lib/coach.functions.ts; pending reviews in Training Admin agent details and the Training Hub call history must mount useReviewPolling, because refreshing status alone does not progress transcription or scoring.
- Play every audio/video recording through the shared VantageMedia player (src/components/media) with its synced transcript; training-admin review responses must include stored transcript segments and text for current and past attempts, so reviews never drop available transcripts. Drive links are copied once into private storage via media-cache, so playback is fast and transcript sync works everywhere.
- OAuth consent route: the managed auth API validates the request Origin against the OAuth Site URL and rejects other origins, so the consent route redirects non-canonical opens to the canonical published origin (CANONICAL_ORIGIN in src/routes/[.]lovable.oauth.consent.tsx); update that constant if the OAuth Site URL changes.
- Grant company-wide Training Admin access through the training_reviewers table (is_training_reviewer), never via the admin role, so trainers see all trainees without broader CRM/admin powers.
- Admin AgentLink assignments must authorize the caller before service-only upline resolution; manual Add Agent must use the caller-checked onboarding invitation helper once, preserving recruiter attribution and avoiding orphan duplicate invitations.
- Synchronize default name-based recruiting slugs in a database trigger after profile permission guards; retain explicitly customized slugs and invalidate portal query caches after profile saves so all name/link views refresh.
- Dialer support uses the linked Google Sheet as the source of truth for logins. Portal writes go through server functions in src/lib/dialer, and dialer passwords are read live from the sheet and never stored in the database, keeping credentials out of the app.

- Keep leader Cal.com credentials encrypted in server-only interview calendar versions; authorize owner leader or super-admin edits using caller-scoped roles, resolve the nearest recruiting upline, and pin the booking calendar on the applicant so reschedules never move calendars after hierarchy/settings changes.

- Stream Drive videos too large for media-cache through /api/public/media/drive/$id (limited to Drive ids referenced by Academy, training and Call Coach content), because Drive sends CORP same-site and browsers refuse direct playback.
- Keep Academy personal notes and playback state owner-private; daily quiz definitions restrict answer keys to editors/server grading, and immutable attempts are written only by authenticated server grading. Enforce daily quiz gates in homework submission, not just the UI; release and existing approvals retain their current rules.
- Live roleplay uses a protected same-origin ElevenLabs relay, single-use tickets, private scenarios and restricted commands. Buffer events before upgrades/opens to retain metadata. SDK analyser taps preserve mixed recordings, Gold Standard grading and submission gates.
- Connection cues unlock on start click and play only on confirmed connection, never in recordings.
- Academy recording learning stores source-hashed, de-identified client-behavior patterns on the recording; new practice reads only published opted-in caller-visible sources and snapshots guidance in private tickets. Source changes/opt-outs invalidate guidance, completed transcripts generate it once, and unknown/failed AI requests require explicit retry; this improves prospects without altering Gold Standard grading or sending raw recordings to ElevenLabs.
- On-demand voice attempts use a stored practice_only flag and an internal published-day anchor for legacy schema compatibility; check active-account access at preparation and ticket claim, bypass daily gates only for practice, and reject homework linking in the database so practice cannot change release progress.
- Personal learning profiles aggregate existing owner-scoped enrollments, lesson completion, homework, quizzes and call reviews rather than duplicating progress; paginate attempt histories and reuse VantageMedia/Call Coach polling for recording review.
- Roleplay startup returns only fictional lead-sheet fields; answers stay server-only.
- Release outcomes use applyReleaseDecision; course locks are RLS (course_release_ok).
- Staff roles bypass dialer_release_ok so they're never locked out.
- Team profiles reuse learning-profile fns via profileId + resolveLearningTarget (RLS-scoped).
- Pending homework can be swapped: a new submission marks the previous waiting one `replaced` (kept as history, ignored by computeTrack/queues) so trainers review only the newest choice; approved days stay locked.
