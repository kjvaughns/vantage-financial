# Load agent roster into Contracting

The uploaded roster has 14 agents with NPN, phone, contract level %, upline and carriers. 13 match existing portal accounts by email. Frank Pace (legitlifestylegroup@gmail.com) has no account yet.

## What gets loaded
1. **Carriers**: Foresters, Aflac, Ethos, GTL, Combined, Newbridge. One carrier exists today; only the missing ones are added. Kaeden's 105% is recorded as the agency's top contract level.
2. **Agent details**: NPN and phone are saved to each matched agent's profile. Existing values are only filled in, never overwritten without being listed for review.
3. **Contract level**: each agent's Level % (50–105) is saved on their contracts.
4. **Appointments**: one Active appointment per agent per listed carrier (about 45 total), so My Contracts and the carrier views fill in.
5. **Hierarchy check**: the roster's uplines (Kaeden → Pranav → Jaden, Kaeden → Jordan Thompson) are compared to the portal's current uplines. Differences are reported to you, not changed automatically, because upline changes reroute contracting links and onboarding.

## Frank Pace
Skipped until he has a portal account, or invited as a new agent — your choice.

## Technical details
- Match on lower-cased email; NPN as a secondary check.
- Carriers inserted with ON CONFLICT by name; agent_contracts upserted on (profile_id, carrier_id) with status active and comp_pct = Level %.
- Profiles updated for npn/phone only where empty; conflicts listed.
- Data changes are made directly, no schema change. Verified afterwards by counting rows and opening Contracting and My Contracts.
