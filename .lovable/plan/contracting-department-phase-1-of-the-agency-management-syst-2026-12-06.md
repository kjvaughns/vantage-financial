# Contracting Department (Phase 1 of the Agency Management System)

## Goal
Give owners and admins one place to see every agent's carrier contracts, carrier relationships and open contracting requests. Give each agent a simple My Contracts page. Finance, Compliance and integrations come in later phases.

## What gets built

### 1. Management area in the portal
- The sidebar gets a new "Management" group, shown only to owners, admins and leaders. It holds Contracting now, with Finance and Compliance to come.
- Leaders see only their own downline. Admins and super admins see the whole company. Agents never see this group.
- Agents get "My Contracts" under Account.

### 2. Contracting: Overview tab
- Status cards: downline agent count, carrier relationships, open requests by stage, contracts waiting on each carrier (for example "Ethos: 3 outstanding").
- A priority list of requests that are stuck, overdue or waiting on action.

### 3. Contracting: Hierarchy tab
- An org chart built from the existing upline structure. Each agent shows NPN, agency level, upline, number of downline agents, active carriers and comp level per carrier.
- Changing an agent's level does not change their carrier comp right away. It creates a "Comp change" request for each carrier the agent is appointed with, and the new comp applies only when that request is Verified & Completed.

### 4. Contracting: Carriers tab
- One card per carrier showing contract level (for example Foresters 110%), contract status, advance structure, carrier debt, appointed agent count and carrier contacts.
- Admins can add and edit carriers. A carrier's detail page lists its appointed agents.

### 5. Contracting: Requests tab (tickets)
- Request types: New appointment, Comp change, Release, Transfer, Other.
- Five stages: Action Required → Submitted → Processing → Approved → Verified & Completed.
- Board and list views with filters for carrier, agent, stage and age. Each request shows its history, notes and assignee.
- Completing an appointment or comp-change request updates that agent's contract record automatically.

### 6. My Contracts (agent view)
- The agent's carriers with appointment status and comp level, plus their own request history.
- Agents can submit a new appointment request, which starts at Action Required for their upline or admin.

## Build order
1. Database tables and access rules
2. Carriers tab (seed with your real carriers once you share them)
3. Requests pipeline
4. Agent contracts, Hierarchy tab and the level-change → comp-request automation
5. Overview cards
6. My Contracts for agents
7. Tests for the rules: who sees what, completion updates contracts, level changes create requests instead of changing comp

## Technical details
- New tables (snake_case, GRANTs before RLS, `(select auth.uid())` policies, indexes on FK and scope columns):
  - `carriers` (name, contract_level_pct, status, advance_structure, carrier_debt, contacts jsonb, notes)
  - `agency_levels` (name, sort_order, default comp % per carrier via `carrier_level_comp`)
  - `agent_contracts` (profile_id, carrier_id, status, comp_pct, writing_number, appointed_at; unique profile+carrier)
  - `contracting_requests` (type, profile_id, carrier_id, stage enum, assignee_id, due_at, payload jsonb, created_by)
  - `contracting_request_events` (request_id, from_stage, to_stage, note, actor_id): append-only history
- Add `npn` and `agency_level_id` columns to `profiles` if they don't already exist. Edit them only through a service-only RPC, because the profile structural guards still apply.
- Scope: reads use `is_admin` OR `is_descendant(auth.uid(), profile_id)` OR owner, so access matches existing hierarchy rules. Stage changes go through one security definer RPC that checks the stage order, logs an event, and applies the contract update on Verified & Completed.
- Level change goes through an RPC that inserts Comp change requests per active contract. Comp stays the same until each request completes.
- Routes: `/portal/management/contracting` (tabs via URL search param), `/portal/management/carriers/$id`, `/portal/contracts`. Sidebar group is gated on the existing role check.
- Server functions live in `src/lib/contracting.functions.ts` with caller-scoped clients. Tests live in `src/lib/contracting.test.ts`.
- Record the module rules in AGENTS.md.

## Optional ideas (not included)
- Email or SMS alerts when a request sits in a stage too long
- Carrier document uploads (contracts, appointment PDFs)
- Bulk importing existing contracts from a spreadsheet
