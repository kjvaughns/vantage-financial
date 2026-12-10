# Independent agent welcome page (/independent)

## Goal
A public page you can share anytime at **vantage-financial.net/independent**, matching the look of /licensed and /unlicensed, for people joining as independent agents through InsuraCloud.

## What's on the page
- Label "Independent agent", headline "Welcome — you're launching as an independent agent".
- A short line saying they get everything through InsuraCloud: contracting, training, leads and tools.
- Two numbered steps, each with a button:
  1. **Start my InsuraCloud setup** → your agency signup link
  2. **Join the InsuraCloud Discord** → https://discord.gg/nsHqr2PEun
- A "Back to Vantage" link at the bottom.
- Hidden from search engines, like the other share pages.

## Technical details
- New route `src/routes/independent.tsx` modeled on `licensed.tsx` (PublicShell, own head() with noindex).
- Links come from `INSURACLOUD_AGENT_URL` and `INSURACLOUD_DISCORD_URL` in `src/lib/applicant-birth-date.ts`, so the email and the page always match.
- No database changes.

## Optional ideas
- Add a "View your welcome page" button linking here in the independent-agent hired email.
