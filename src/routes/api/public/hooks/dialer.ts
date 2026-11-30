import { createFileRoute } from "@tanstack/react-router";
import { buildDigestHtml } from "@/lib/dialer/digest";
import { DIALER_DIGEST_CC_EMAIL, DIALER_SHEET_URL, DIALER_SUPPORT_EMAIL, previousCentralDay } from "@/lib/dialer/shared";

/**
 * Dialer support jobs, called by pg_cron with the publishable key in `apikey`
 * (same scheme as email-dispatch):
 *   {"job":"sync"}   every 10 min — pull dialer logins from the Google Sheet
 *   {"job":"digest"} daily 8 AM CT — email support yesterday's requests
 */

async function runDigest(admin: any) {
  // Scheduled at both 13:00 and 14:00 UTC; only the run that lands at 8 AM Central sends.
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/Chicago", hour: "2-digit", hourCycle: "h23" }).format(new Date()));
  if (hour !== 8) return { sent: false, skipped: "not 8 AM Central" };
  const { start, end, label } = previousCentralDay(new Date());
  const { data, error } = await admin.from("dialer_requests")
    .select("agent_name, lead_types, states, last_change, changed_at, baseline_lead_types, baseline_states")
    .gte("changed_at", start.toISOString()).lt("changed_at", end.toISOString())
    .neq("last_change", "admin").not("status", "in", "(inactive,terminated)")
    .order("changed_at");
  if (error) throw error;
  const { data: actions, error: ae } = await admin.from("dialer_requests")
    .select("agent_name, account_action, dialer_username")
    .gte("account_action_at", start.toISOString()).lt("account_action_at", end.toISOString())
    .not("account_action", "is", null).order("account_action_at");
  if (ae) throw ae;
  const total = (data?.length ?? 0) + (actions?.length ?? 0);
  if (!total) return { sent: false, count: 0 };
  const html = buildDigestHtml(label, data ?? [], actions ?? []);
  const { sendRawEmail } = await import("@/lib/email-templates/send-email");
  const res = await sendRawEmail(DIALER_SUPPORT_EMAIL, `Dialer requests for ${label} (${total})`, html, {
    idempotencyKey: `dialer-digest-${label}`,
  });
  // Copy to KJ as a separate send (one recipient per send).
  await sendRawEmail(DIALER_DIGEST_CC_EMAIL, `[Copy] Dialer requests for ${label} (${total})`, html, {
    idempotencyKey: `dialer-digest-cc-${label}`,
  }).catch((e) => console.error("[dialer-digest] copy failed", e));
  return { sent: res.sent, count: total };
}

export const Route = createFileRoute("/api/public/hooks/dialer")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const key = request.headers.get("apikey");
        const expected = process.env["SUPABASE_PUBLISHABLE_KEY"] || process.env["VITE_SUPABASE_PUBLISHABLE_KEY"];
        if (!key || !expected || key !== expected) return Response.json({ error: "Unauthorized" }, { status: 401 });
        let job = "sync";
        try { const b = (await request.json()) as { job?: string }; if (b?.job === "digest") job = "digest"; } catch { /* default */ }
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          if (job === "digest") return Response.json({ ok: true, job, ...(await runDigest(supabaseAdmin)) });
          const { syncFromSheet } = await import("@/lib/dialer/sheets.server");
          return Response.json({ ok: true, job, ...(await syncFromSheet(supabaseAdmin)) });
        } catch (e) {
          console.error("[dialer-hook] failed", e);
          return Response.json({ error: "Job failed" }, { status: 500 });
        }
      },
    },
  },
});
