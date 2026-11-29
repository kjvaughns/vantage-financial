# Unlicensed next steps: course first, then Sarah, then Discord

Goal: higher conversion for unlicensed applicants by making one clear order of actions on both the public `/unlicensed` page and the after-application unlicensed success page.

## New order on the page

```text
1. Get your pre-licensing course   [Get the course →]  (code VANTAGE, big gold button)
2. Text Sarah Bennett, Pipeline Director   [Text Sarah →]
   "Your primary point of contact until you're licensed"
3. Join the unlicensed Discord   [Join Discord →]
   Group session reminder (Mon/Thu 6 PM Central) stays as a small note
```

- Step 1 is the visual hero of the steps: largest card, numbered "Step 1", gold primary button, short line on why it comes first. State requirements / NIPR links move under it as small secondary links.
- Step 2 introduces Sarah as Vantage's Pipeline Director and everyone's primary contact until licensed. Two buttons:
  - "Text Sarah — I got the course" opens the phone's text app with a pre-typed message: "Hi Sarah, it's {first name}. I just purchased the pre-licensing course with code VANTAGE and I'm ready to get started!"
  - "Text Sarah — I haven't yet" pre-types: "Hi Sarah, it's {first name}. I haven't purchased the course yet, but I plan to get it by ____." 
  - Small fallback line with her number for desktop users.
- Step 3 is the Discord join button.
- The separate Sarah contact block at the bottom is removed on these pages (no duplicate).
- First name is filled in on the after-application page; the public page uses a neutral greeting.

## Technical details
- Edit `UnlicensedNextSteps` in `src/components/vantage/next-steps-sections.tsx` (accept optional `firstName`), shared by `src/routes/unlicensed.tsx` and `src/routes/application-complete/unlicensed.$token.tsx`; remove `SarahContact` from both.
- Add `sarahCourseSmsHref(firstName, purchased: boolean)` in `src/lib/sarah-support.ts` with a unit test for both message bodies; add `PIPELINE_TITLE = "Pipeline Director"` used only here (email footer title unchanged).
- Update the unlicensed email copy in `src/lib/email/catalog.ts` only if it lists steps in a different order (match: course → text Sarah → Discord).
- Update memory: Sarah is prominent on unlicensed next steps as Pipeline Director; stays subtle elsewhere.
- Licensed pages unchanged.
