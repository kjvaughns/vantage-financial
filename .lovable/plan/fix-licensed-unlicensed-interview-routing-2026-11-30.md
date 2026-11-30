# Fix licensed / unlicensed interview routing

## What is happening
Your saved settings are correct: your 1:1 call (15min) is set to Licensed, and your group interview (seats) is set to Unlicensed.

The problem is the fallback. When an applicant has no recruiter picked (opens /apply directly, picks "someone else", or picks a recruiter who is inactive or not receiving applicants), the site skips everyone's settings and uses a built-in default: your 1:1 call, for licensed and unlicensed alike. So unlicensed people who come in without a recruiter see 1:1 times instead of the group interview.

Recent applications confirm it: unlicensed applicants with a recruiter got the group interview; several unlicensed applicants without one got the default 1:1 call.

## The fix
1. When no leader's calendar applies, use your (the company owner's) saved events by audience before the built-in default:
   - Licensed → your 1:1 call
   - Unlicensed → your group interview
2. Keep the built-in default only as a last resort if you have no saved events.
3. Apply the same rule to booking, rescheduling and the confirmation/scheduling page so a page can't show one calendar and book another.
4. Keep your reserved orientation times blocked on the 1:1 call.
5. Already-booked interviews are not moved.

## Check
- Open /apply with no recruiter: Licensed shows 1:1 times, Unlicensed shows group sessions with seats.
- Same with a recruiter link under you.
- Add tests for the no-recruiter licensed and unlicensed cases.

## Technical details
- `src/lib/interview/calendar.server.ts`: in `calendarFromLeaderChain`, after the leader walk and the `unlicensed_group` lookup, look up enabled `purpose='interview'` rows owned by the super admin (company owner) and pick the one whose audience covers the applicant via `audienceCovers`; then `primaryCalendar()`.
- Agency strategy calls (licensed null) keep licensed routing.
