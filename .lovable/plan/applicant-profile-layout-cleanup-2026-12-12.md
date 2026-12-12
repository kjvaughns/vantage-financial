# Applicant profile layout cleanup

Three changes to the applicant profile (drawer and full page). Nothing about what gets saved, stage rules or emails changes — only where things sit.

## 1. Show each fact once
- **Date of birth and age**: one spot, in the "Who they are" section (editable date of birth, age shown next to it, "36+ · Independent route" tag when it applies). Removed from the top summary and the Contact & licensing panel.
- **Watched video**: only in "Who they are". Removed from Contact & licensing.
- **Stage, Recruiter, Upline**: stay at the top. The top summary's Recruiter and Upline become the place you change them (small pickers, same rules as today, upline only editable by people allowed to). The duplicate Stage/Recruiter/Upline dropdowns lower down go away; the stage dropdown with Declined / Hired – Independent moves next to the Previous/Next stage buttons.
- Top summary keeps: License, Recruiter, Upline, In this stage.

## 2. Contact strip at the top
Right under the name and stage row, one strip showing:
- Phone number, email, city/state and license status as readable text
- Call, Text, Email, Log activity, Copy phone, Copy email buttons beside them
- "Last contacted N days ago" in the same strip

## 3. Two columns on the full page
```text
┌ Header: name · stage · prev/next · stage picker · priority · Promote ┐
├ Contact strip: phone · email · city/state · license · actions       ┤
├ Summary: License · Recruiter · Upline · In this stage               ┤
├ Next step banner                                                    ┤
├──────────── Who they are ────────┬──────── What's next ────────────┤
│ Application & background         │ Interview (reschedule)          │
│  applied, work auth, DOB/age,    │ Upcoming follow-up + editor     │
│  how they found us, referred by, │ AgentLink contracting           │
│  landing page, video, Why Vantage│ Overview meeting                │
│ Agency application (if agency)   │ Recent activity (See all)       │
│ Contact details (editable):      │ Add a note                      │
│  name, email, phone, address,    │                                 │
│  ZIP, city, state, NPN,          │                                 │
│  licensing status, Instagram     │                                 │
└──────────────────────────────────┴─────────────────────────────────┘
```
- Full page: two columns side by side on wide screens.
- Drawer and phones: one column, "What's next" first, then "Who they are", so action items are reached with less scrolling.
- Other tabs (Activity, Emails, Training, Contracts, Evaluation) stay as they are.

## Technical details
- All work in `src/components/vantage/applicant-record.tsx`; split the overview into `WhoPanel` and `NextPanel` pieces inside the same file (or a sibling file if it gets large).
- Two-column grid only when the Wrapper is the full-page variant (`lg:grid-cols-2`); drawer stays single column with order flipped via CSS order classes.
- Reuse existing `save`, `onStage`, `changeUplineFn` and `EditSelectField` handlers unchanged; the stage picker keeps the independent confirm flow from the list page.
- Check in the browser at 1280 wide (full page) and in the drawer, confirming each field appears once and edits still save; build entry must be clean.
