# Positions ladder and carriers-only contracting

## Goal
Contracting tracks only which carriers each person is contracted with and their writing numbers. Comp levels and percentages leave Contracting (InsuraCloud handles them). People get a Vantage position instead of the Agent / Leader / Manager titles, and the position decides team access.

## Positions
| Position | % | Promotion checklist (admin confirms) |
|---|---|---|
| Agent | — | Starting position |
| Supervising Agent (SA) | 65% | $20k/mo personal issued, 2 active downlines, 3-month IMO wait |
| SA 2 | 70% | Promoted an SA, GA requirements not met |
| General Agent (GA) | 80% | 2+ personal downlines, promoted an SA, $100k/mo hierarchy issued |
| GA 2 | 85% | Promoted a GA, MGA requirements not met |
| Master General Agent (MGA) | 90% | 5+ directs, promoted a GA, $250k/mo issued |
| Vice President (VP) | 100% | Promoted an MGA, $500k/mo issued |
| President (PR) | 110% | $750k/mo hierarchy issued |
| Partner (PA) | 120%+ | $1M/mo issued; HL bumps available after |

## What changes for people
1. **Contracting**
   - My Contracts, Team Coverage and Carriers show carrier, status and writing number only. No comp % or level.
   - Hierarchy tab: the level picker is removed. Changing someone's position no longer creates comp-change requests.
   - Request types stay New appointment, Release, Transfer and Other. Comp change is hidden for new requests, and existing ones stay readable.
2. **Positions**
   - Every profile shows a position badge in the portal, team views, user admin and the leaderboard.
   - Admin > Users gets a "Change position" dialog. It shows the checklist for the target position, which the admin ticks before confirming, plus an optional note. Each change is logged with who made it, when, and the old and new position.
   - The position history is shown on the person's profile.
3. **Access**
   - Agents see only their own data.
   - SA and up (SA, SA 2, GA, GA 2, MGA, VP, PR, PA) get today's leader team access: they see their downline, receive applicants, own AgentLink links and can use contracting management for their team.
   - Admin and Super Admin stay separate and are set independently of position.
   - Everyone currently a Leader or Manager starts as SA. Everyone else starts as Agent. Admins then set real positions.

## Technical details
- New `positions` lookup table (key, label, short code, percent label, rank, grants_team_access, checklist text[]) seeded with the ladder; `profiles.position_key` (default `agent`); `position_changes` audit table. GRANTs + RLS: everyone signed in reads positions; position changes go only through a security-definer RPC `set_position(_profile, _position, _note, _checked jsonb)` restricted to admins.
- Keep `user_roles` as the internal permission store so the ~40 existing leader/manager checks, upline resolution, the AgentLink re-route trigger and RLS keep working unchanged: `set_position` adds or removes the `leader` role based on `grants_team_access`. `manager` is retired from new assignments (existing rows backfilled to SA/leader). Admin roles are untouched.
- The UI stops showing Agent/Leader/Manager labels and shows position labels instead; role pickers in user admin/invitations become position pickers (admin flag separate).
- Contracting: remove level UI and the `set_agent_level` call path; mark `agent_levels`, `agency_levels`, `carrier_level_comp` and appointment comp columns DEPRECATED (no drops); hide the `comp_change` type in the new-request form.
- Tests: position → team access mapping, checklist per position, set_position rejects non-admins, contracting coverage tests updated without comp.
- Update memory (contracting rule) and AGENTS.md (positions drive the leader role via set_position).

## Optional ideas
- Monthly production entry so the app can flag who qualifies.
- HL bump tracking for Partners.
