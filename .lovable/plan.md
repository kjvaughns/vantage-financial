# Hide "group" from applicants and reword the referral question

## 1. Never tell applicants the interview is a group one
Applicants booking the unlicensed session should see it as a normal interview. Behind the scenes it stays a group event (same calendar, seats, Mon/Thu 6pm Central routing).

Applicant-facing wording to change:
- Application form: "Reserve your seat in a group interview" becomes "Book your interview call"; the note "This is a live group interview with other candidates…" becomes the same neutral note licensed applicants see (live availability in your time zone, booked automatically, invite in your email).
- Time picker confirmation: "group interview with Vantage" becomes "interview with Vantage".
- Form error: "a group interview session" becomes "a time for your interview".
- Unlicensed page: remove "No 1:1 interview for you — unlicensed candidates join a live group session…"; describe it as an interview on Mondays or Thursdays at 6:00 PM Central.
- Post-application next steps and applicant emails: replace "group session" with "interview" / "interview call" and "your seat is reserved" with "your interview is booked".

Unchanged: staff/admin screens, Training Admin and calendar settings keep saying "group" so the team still knows.

## 2. Referral question wording
- Label "Who referred you?" becomes "Who did you talk to?"
- Helper text becomes: "Only pick someone if you personally talked with them. If you messaged us or found Vantage on your own, choose "I found Vantage on my own" — our team will reach out."
- Empty-box placeholder "Search for your recruiter…" becomes "Pick a name…"
- Bad-link note drops "recruiter": "…search below, or type their name and choose "Add" if they aren't listed yet."
- Form error "who referred you" becomes "who you talked to".

## Technical details
- Files: src/routes/apply.tsx, src/components/vantage/interview-slot-picker.tsx, src/components/vantage/recruiter-combobox.tsx, src/routes/unlicensed.tsx, src/components/vantage/next-steps-sections.tsx, applicant-facing lines in src/lib/email/catalog.ts.
- Copy only; no routing, booking, seat or referral-attribution logic changes. Save a memory: never show "group" wording to applicants.
- Verify in the browser: answer "unlicensed" on /apply and confirm no "group" text appears; check the new referral label and placeholder.
