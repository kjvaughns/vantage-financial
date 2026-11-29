# Portal Design Fix Plan

Goal: make the Vantage portal simple, easy to understand and visually appealing, organized around its three jobs: Onboarding, Training and Recruiting. No workflow, permission, grading or email rules change. This is a visual and layout pass only.

## Guiding rules
- Every page answers three things at the top: where am I, what's my next step, what's my progress.
- One primary action per screen, in gold. Everything else is quiet.
- Same building blocks everywhere: page header, stat cards, section panels, empty states, status badges.
- Plain language labels; no internal jargon.
- Works cleanly on phones (no sideways scrolling, tap-friendly buttons).

## Phase 1 — Shared foundation (applies everywhere)
- Standard page header: title, one-line description, primary action on the right.
- Unified status badges (stage, homework, review, dialer) with one color meaning per state.
- Friendly empty states with a next-step button instead of blank tables.
- Consistent loading placeholders and spacing.
- Sidebar grouped into three clear sections: Recruiting, Onboarding, Training, plus Admin for staff.

## Phase 2 — Training Hub (top priority)
- Week view as a clear step path (Mon–Thu, Thursday = release call) with locked / open / done states.
- Each day card follows the same flow: Watch lesson → Pass quiz → Roleplay attempts → Submit for homework, with a progress bar.
- AI Sales Coach tab: big "Start roleplay" button, client card, recent attempts list with scores.
- Getting Started: script and objection sheet links shown as tidy resource cards.

## Phase 3 — Applicant record (recruiting)
- Single "command center" layout: header with name, stage, recruiter and upline; next-step card; tabs for Details, Onboarding, Training, Activity.
- Pipeline board: cleaner cards (name, stage age, licensing badge), clearer column headers with counts.

## Phase 4 — Onboarding
- Checklist styled as numbered steps with substeps, overall percent, and the current step highlighted.
- AgentLink contracting step shown as a clear call-to-action card.

## Phase 5 — Profile and secondary pages
- Profile: learning progress summary at top (course %, homework done, average score), then attempt history.
- Tasks, Calendar, Leaderboard, Dialer, Resources, Settings: apply shared header, panels and empty states.
- Leaderboard: podium for top 3, simple ranked list below.

## Phase 6 — Admin pages
- Training Admin, Users, Stages, Emails, Dialer admin, Settings: shared header, filter bar and table style; review queue shown first in Training Admin.

## Phase 7 — Light landing page polish
- Match new fonts and surfaces, tighten spacing, keep the VSL-first flow and application steps exactly as they are.

## Checks after each phase
- Desktop and phone screenshots of every touched page.
- Build passes; existing tests still pass.

## Technical details
- Shared pieces in `src/components/portal/` (PageHeader, StatCard, Panel, EmptyState, StatusBadge); tokens only in `src/styles.css`.
- Pages touched: `portal/training.tsx`, `practice.tsx`, `profile.tsx`, `onboarding.tsx`, `pipeline.tsx`, `applicants/*`, `tasks.tsx`, `calendar.tsx`, `leaderboard.tsx`, `dialer.tsx`, `resources/*`, `settings.tsx`, `admin/*`, portal `route.tsx` sidebar, and the public landing route.
- No database or server function changes.
