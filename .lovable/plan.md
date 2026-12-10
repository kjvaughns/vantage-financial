# Independent Agent (InsuraCloud self-serve) hiring option

## Goal
When you don't want someone on your direct team, you can mark them as an **Independent Agent** from the applicant's Stage dropdown. They immediately get a "You're hired as an independent agent" email with their InsuraCloud signup link and the InsuraCloud Discord invite.

## What you'll see
- New Stage option **Hired – Independent (InsuraCloud)** in both places Stage appears: each applicant row on the Applicants list and the Stage field inside an applicant's profile. Also added to the **All stages** filter.
- Picking it asks for confirmation ("This sends the independent agent email to <name>"), then saves and sends.
- The applicant shows a purple **Independent Agent** badge instead of a stage chip; next steps/onboarding for your team are hidden (same as Not Hired).
- Moving them back to a normal stage clears it (no email is sent again unless re-selected later).

## The email (to the applicant)
- Subject: "Welcome aboard — you're hired as an independent agent"
- Body: congratulations, they're joining as an independent agent through InsuraCloud, where they get everything they need (contracting, training, leads, tools).
- Button 1: **Start my InsuraCloud setup** → https://insuracloud.ai/join/agency/0c079786a91cf4fc40cd282bc09fda48
- Button 2: **Join the InsuraCloud Discord** → https://discord.gg/nsHqr2PEun
- Uses the same Vantage email look and support footer as your other applicant emails.

## Technical details
- Add `independent` to `RECRUITING_STATUSES` in `src/lib/recruiting.ts` (label "Independent Agent", tone purple) and treat it as closed in `isClosedRecruitingStatus`; extend the DB check constraint on `recruiting_status` if one exists (migration).
- Add `INSURACLOUD_DISCORD_URL` beside the other InsuraCloud links in `src/lib/applicant-birth-date.ts` (or move all three into a small `insuracloud.ts`).
- New `independent_agent_hired` template in the live catalog `src/lib/email/catalog.ts` with both CTAs.
- New server function `hireAsIndependent(applicantId)`: caller-scoped access check, sets `recruiting_status='independent'`, sends the template once via the existing dispatcher with idempotency key `independent-hired-<applicantId>`.
- Wire the option in `applicant-record.tsx` and `portal/applicants/index.tsx` (`moveToStage`/`onStage`), plus filter + badge.
- Tests: closed-status helper includes `independent`.

## Optional ideas
- Also show the Discord link on the 36+ self-launch screen of the application.
