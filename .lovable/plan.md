# Pause or terminate an agent's dialer

## What you'll get
- In Admin → Dialer Support, each agent row gets a **Pause**, **Resume** and **Terminate** action (terminate asks to confirm).
- The action writes the agent's status in the Google Sheet's new **Status** column (Active / Pause / Delete), so Justin sees it right away.
- Justin also gets an email right away for each pause, resume or termination. The 8 AM digest gets a new "Pause / Terminate" section listing them too.
- The agent gets an email: "Your dialer access is paused", "…has been resumed" or "…has been closed".
- Agent's Dialer Support page: when paused, the login is hidden and they see "Paused by your admin". When terminated, the login and request form are gone and they see "Dialer access closed".
- If Justin changes the Status dropdown in the sheet himself, the portal picks it up on the next sync and sends the same agent emails.
- Terminating removes the agent's dialer record from the portal once Justin marks the row done/deletes it. Their portal account itself is not deleted.

## Spreadsheet
Your screenshot shows the sheet now has Status in column B, which moves Lead Types, States, Username, Password and New Request one column to the right. The app currently reads the old layout. Before changing anything, I'll read the sheet's header row and match the app to it, so logins don't get read from the wrong columns.

## Technical details
- `sheets.server.ts`: read headers by name (Agent Name, Status, Lead Types, States, Username, Password, New Request) instead of fixed letters; add `writeAccountStatus(row, "Active"|"Pause"|"Delete")`; new rows default Status = Active.
- Migration: extend `dialer_requests.status` to allow `paused` and `terminated`; add `status_changed_at`, `status_changed_by`, and a `pending_action` ('pause'|'resume'|'terminate') for the digest.
- `dialer.functions.ts`: admin-only `setDialerAccountStatus({ requestId, action })`, checked with the existing admin role check; writes the sheet, updates the row, enqueues Justin + agent emails, audit log entry.
- Sync: map the sheet Status to the DB status; a change fires the agent email. Paused/terminated users get no credentials from `access.server.ts`, and requests are blocked server-side.
- Termination: row status Delete in the sheet; DB record marked terminated (kept for history, hidden from lists) so nothing breaks if a row is removed.
- `catalog.ts`: add `dialer-access-paused`, `dialer-access-resumed`, `dialer-access-terminated` (agent) and `dialer-admin-action` (Justin, includes the sheet link). `digest.ts`: new section.
- Tests: status mapping from sheet values, and that paused/terminated agents can't read credentials or submit requests.
