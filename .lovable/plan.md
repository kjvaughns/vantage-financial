# Contracting refresh, inspired by Agent Cloud (simpler version)

Keep Vantage's five request stages and current data. Borrow Agent Cloud's cleaner, card-based look.

## 1. My Contracts (agents)
- Summary bar at top: Active contracts, In progress, Missing writing numbers.
- One card per carrier: carrier initials, name, comp %, status badge, writing number (or a gold "Missing writing #" callout), and an "Open carrier portal" button when a link is saved.
- Short list of the agent's open requests with their current stage.

## 2. Team Coverage (leaders/admins, new tab in Contracting)
- One card per agent in the viewer's downline (admins: everyone): name, upline, level, and a pill for each carrier they're contracted with.
- Coverage line, e.g. "3 of 5 carriers".
- Filters: All, Fully contracted, Missing carriers, Pending requests, Missing writing #.
- Clicking an agent opens their contracts and open requests.

## 3. Carrier Directory cards
- Carriers tab switches from a table to tiles: name, status, contracted agents count, portal link, turnaround time, pay frequency, support phone, main contact.
- Comp % and carrier debt stay visible only to leadership/admin, as today.
- Carrier detail page gets an edit form for the new fields.

## 4. Requests queue
- Filter pills with counts: Needs attention, In progress, Completed.
- Each ticket row: agent, carrier, type, days open, stage, and one "Move to next stage" button (with confirmation); stale tickets (7+ days) highlighted.

## Not included
- No extra statuses, no SureLC/NIPR syncing, no PDF comp-grid reading, no second appointment database.

## Technical details
- Migration: add nullable columns to `carriers`: `portal_url`, `turnaround`, `pay_frequency`, `support_phone`. Existing RLS/column restrictions stay; agents see portal link/turnaround/pay frequency/support phone only for carriers they're appointed with (same as current carrier visibility).
- Extend `src/lib/contracting.functions.ts` reads; add caller-scoped `updateCarrierDetails` (leader/admin) and reuse existing stage-advance RPC for the one-click button.
- UI in `src/components/vantage/contracting.tsx`, `portal/contracts.tsx`, `management/contracting.tsx` (new `coverage` tab via URL search), `management/carriers.$carrierId.tsx`.
- Coverage computed client-side from existing contracts + downline profiles; pure helper `computeCoverage` with a small test (fully contracted, missing carriers, missing writing #).
- Verify signed in as agent and as admin at desktop and mobile widths.

## Optional ideas
- Agents can paste their own writing number, pending leader approval.
