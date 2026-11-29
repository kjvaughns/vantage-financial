# Portal Design Fix — Remaining Phases

Visual and layout only. No changes to stages, permissions, emails, grading or booking. Keep everything simple, plain-language and consistent with the new Training Hub style.

## 1. Applicant record (Applicants → open a person)
- Top summary card: name, stage badge, licensed / not licensed, Recruiter and Upline side by side, days in current stage.
- "Next step" card under it with the single most important action (e.g. book interview, send onboarding, review homework).
- Content split into tabs: Details, Onboarding, Training, Activity, so the page isn't one long scroll.
- Applicants list: cleaner rows/cards with name, stage age and licensing badge; column headers with counts.

## 2. Onboarding steps
- Checklist shown as numbered steps using the same step track as Training, with the current step highlighted and overall percent at top.
- Substeps nested under each step; AgentLink contracting shown as a clear call-to-action card.

## 3. Profile summary (My Progress)
- Four summary cards at top: course completion %, homework submitted, average coach score, practice attempts.
- History below, unchanged in content.

## 4. Tasks, Calendar, Dialer Support
- Tasks: grouped Overdue / Today / Upcoming with counts; friendly empty state.
- Calendar: clearer "today" highlight and an upcoming-list view on phones.
- Dialer Support: status card at top (account status, lead types, states), request form below.

## 5. Admin pages
- Same page header, filter bar and table style across Admin, Users, Stages, Emails, Dialer admin, Training Admin, Settings, Audit Log.
- Training Admin opens on the review queue first.

## 6. Landing page touch-ups
- Match the portal fonts and surfaces, tighten spacing, cleaner section cards.
- VSL-first order, application steps and copy stay exactly as they are.

## Checks
- Desktop and phone screenshots of every touched page; no sideways scrolling.
- Build passes; existing tests still pass.

## Technical details
- Reuse `src/components/portal/ui.tsx` (PageHeader, Panel, MetricCard, StepTrack, ProgressBar, Tabs, EmptyState, Badge).
- Files: `portal/applicants/*` (and the shared applicant record component it renders), `portal/onboarding.tsx`, `portal/profile.tsx` and its profile component, `portal/tasks.tsx`, `portal/calendar.tsx`, `portal/dialer.tsx`, `portal/admin/*`, `src/routes/index.tsx`.
- Tab state for the applicant record stored in the URL search params.
- No database or server function changes.
