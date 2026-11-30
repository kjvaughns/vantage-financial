# Simple agent release list + unlock existing agents

## What's wrong today
- No one in the portal has a release status yet, so every existing agent is locked out of release-only courses and Dialer Support.
- Your own account has no applicant record, so the release check can never pass for you.
- Releasing someone means opening each agent's training details; there's no quick list.

## 1. Unlock everyone who was here before the update
- One-time step: mark every existing agent with a portal account as **Full release**, so they keep using courses and Dialer Support.
- No emails are sent for this, and nothing about their training progress or stage changes.
- New agents who join from now on start unreleased, as designed.

## 2. Owners and staff are never locked
- Super admins, admins, managers and leaders always pass the release check (courses and Dialer Support), even without an applicant record. This fixes your account.

## 3. New "Release" tab in Training Admin
- A plain list of agents you can see: name, email, current release status badge (Not released, Full, Conditional, Try again, Failed), and date decided.
- Search box and a status filter.
- One **Set status** button per row opening a small menu: Full release, Conditional release (asks for the conditions), Try again (asks for a note), Failed (asks for a note), and **Reset to not released**.
- Same emails as today go out when you choose an outcome; resetting sends no email.
- Optional: tick several rows and apply Full release to all at once.

## Technical details
- Migration: backfill `applicants.release_status='full'`, `release_decided_at=now()` for applicants with `portal_profile_id` and null status (no stage change, no email). For portal users with no applicant (e.g. kjvaughns13), the staff bypass covers them.
- Update `course_release_ok` and `dialer_release_ok` to return true when `has_role` admin/super_admin/manager/leader.
- New server fn `listReleaseRoster` (caller-scoped via existing applicant-scope helper) and reuse existing training admin action → `applyReleaseDecision`; add `reset` decision that clears release fields without emailing. Bulk = loop over the same call.
- UI in `src/routes/_authenticated/portal/admin/training.tsx` as a new tab.
- Tests: bypass for staff roles, backfilled agent passes, reset blocks access again.
