# Sales & Compliance Vault

One place where agents log each sale with its call recording, and where you (Agency Owner) and admins can search, play, read, download and audit every recorded sale.

## What agents get — "My Sales"
- New sidebar item **My Sales** with a **Log a sale** button.
- Form: client name, client state, date sold, carrier (from your active carriers), monthly premium (optional), notes (optional).
- Recording: upload a file (mp3, m4a, wav, mp4, webm) **or** paste a Google Drive link. Drive links are copied into private storage right away, so the recording stays even if the agent later unshares it.
- List of their own sales with status: Processing → Transcribed → Scored, plus their script score.
- Agents can open their own recording and transcript. They can't delete a sale once submitted (compliance record).

## What you get — "Compliance Vault" (Management)
- Agency-wide table: agent, client, state, carrier, date sold, premium, script score, review status.
- Filters: agent, state, carrier, date range, score band (Green / Amber / Red), review status (New, Reviewed, Flagged).
- Each sale opens with the normal player and synced transcript, the original Drive link, and a **Download** button whose file is named `Agent_Client_State_Date`.
- Mark as Reviewed or Flagged, with a note.
- **Export CSV** of the filtered list.
- Leaders (SA and up) see only their own team's sales; you and admins see everyone.

## Compliant Script Meter
- After transcription, AI checks the call against a checklist and gives a 0–100 score with a colored gauge.
- Each item shows Met / Missed with a clickable timestamp that jumps to that moment.
- Starting checklist (you can edit it on a settings screen):
  1. Recorded-line disclosure
  2. Agent name and licensed-agent identification
  3. Client identity and date of birth confirmed
  4. Health questions read word for word, client answers directly
  5. Replacement question (existing coverage) asked
  6. Premium, coverage amount and carrier recapped
  7. Bank draft authorization and draft date confirmed
  8. Client consent / no pressure statement
- Items can be marked required: missing any required item caps the result at Amber (Red if 2+ missed).

## Build order
1. Storage and tables for sales, recordings, checklist and reviews, with access rules.
2. Agent Log-a-sale form and My Sales list.
3. Transcription using the existing transcript system.
4. Script Meter scoring and checklist settings.
5. Compliance Vault table, filters, player, download, review and CSV export.
6. Test as an agent, a leader and you.

## Technical details
- Private bucket `sales-recordings` (audio/video, ~500MB limit); RLS on storage.objects: owner insert own folder; read via signed URLs from server functions after access check.
- Tables: `sales` (agent_profile_id, client_name, client_state, sold_on, carrier_id, monthly_premium, notes, drive_url, storage_path, transcript_id → media_transcripts, status, score, review_status, review_note, reviewed_by/at); `compliance_checklist_items` (label, guidance, required, sort, active); `sale_compliance_results` (sale_id, item_id, met, timestamp_ms, evidence). Grants + RLS: agent own rows; leaders via `is_descendant`; admins via `is_admin`; checklist editable by admins only.
- Reuse `drive-stream.server.ts` / media-cache for Drive copy, `academy/transcribe.server.ts` for transcription, VantageMedia for playback, Lovable AI Gateway (default model) with structured output for scoring, mirroring `coach-scoring.ts`.
- Server functions in `src/lib/sales.functions.ts`; pure scoring/score-band logic in `src/lib/sales-compliance.ts` with tests.
- Routes: `portal/sales.tsx`, `portal/management/compliance.tsx`.

## Optional ideas
- Policy number and face amount fields.
- State-specific disclosure items.
- Weekly email to you listing flagged calls.
