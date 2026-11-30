# Team member profiles from My Team

## Goal
On My Team, clicking a person's name opens their full profile: contact and account info plus their training progress, homework, quizzes, practice and recordings.

## What you'll see
- Each name in the My Team tree becomes clickable (the expand arrow and "Change upline" keep working as now).
- A new page for that person shows:
  - Header: name, photo/initials, role, team, status (active/inactive), release status.
  - Info card: email, phone, state, NPN/license info, recruiter, upline, join date, recruiting link.
  - Progress numbers: courses complete, homework submitted/approved, practice calls, quizzes passed.
  - Tabs: Courses, Homework, Quizzes, Practice attempts, All recordings — same look as your own profile, with recordings playable in the Vantage player.
- A "Back to My Team" link.

## Who can open it
- Only people above them in the hierarchy, training reviewers, and admins. Anyone else gets a "not available" message. No edits are possible from this page.

## Technical details
- New route `src/routes/_authenticated/portal/team.$id.tsx`; Link from `TreeNode` in `organization.tsx`.
- Generalize `getLearningProfile` / `getLearningHistory` (and practice history) to accept an optional `profileId`, defaulting to caller. Queries stay caller-scoped (RLS); first verify access with an existing downline/reviewer/admin check and reject otherwise, so errors never appear as empty lists.
- Verify existing SELECT policies on profiles, training_progress, roleplay attempts, quiz attempts, call_reviews and enrollments allow upline/reviewer reads; add a migration only for tables that don't.
- Reuse the existing profile tab components with a `profileId` prop.
