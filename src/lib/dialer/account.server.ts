import { ACCOUNT_SHEET_LABEL, DIALER_DIGEST_CC_EMAIL, DIALER_SUPPORT_EMAIL, deriveDialerStatus } from "./shared";
import { buildAccountActionHtml, type AccountAction } from "./digest";

const TEMPLATE: Record<AccountAction, string> = {
  pause: "dialer-access-paused", resume: "dialer-access-resumed", terminate: "dialer-access-terminated",
};

/** Email the agent (and optionally Justin + KJ) about a pause, resume or termination. */
export async function notifyAccountStatus(admin: any, r: any, action: AccountAction, opts: { notifyJustin: boolean }) {
  const stamp = Date.now();
  try {
    const { data: prof } = await admin.from("profiles").select("email, first_name").eq("id", r.user_id).maybeSingle();
    if (prof?.email) {
      const { sendEmail } = await import("@/lib/email/dispatch.server");
      await sendEmail({
        template: TEMPLATE[action] as any, to: prof.email, toName: r.agent_name, profileId: r.user_id,
        sendKey: `${r.user_id}:${action}:${stamp}`, ignorePrefs: true,
        context: { first_name: prof.first_name ?? r.agent_name.split(" ")[0], dialer_lead_types: (r.lead_types ?? []).join(", "), dialer_states: (r.states ?? []).join(", ") } as any,
      });
    }
  } catch (e) { console.warn("[dialer] agent status email failed", e); }
  if (!opts.notifyJustin) return;
  try {
    const { sendRawEmail } = await import("@/lib/email-templates/send-email");
    const verb = action === "pause" ? "Pause" : action === "resume" ? "Resume" : "Terminate";
    const subject = `Dialer: ${verb} ${r.agent_name}`;
    const html = buildAccountActionHtml(r.agent_name, action, r.lead_types ?? [], r.states ?? [], r.dialer_username ?? null);
    await sendRawEmail(DIALER_SUPPORT_EMAIL, subject, html, { idempotencyKey: `dialer-action-${r.id}-${action}-${stamp}` });
    await sendRawEmail(DIALER_DIGEST_CC_EMAIL, `[Copy] ${subject}`, html, { idempotencyKey: `dialer-action-cc-${r.id}-${action}-${stamp}` }).catch(() => {});
  } catch (e) { console.warn("[dialer] support action email failed", e); }
}

/** Caller must already be an authorized admin. Writes the sheet first so Justin sees it. */
export async function applyAccountAction(admin: any, userId: string, action: AccountAction) {
  const { data: r, error } = await admin.from("dialer_requests").select("*").eq("user_id", userId).maybeSingle();
  if (error) throw new Error(error.message);
  if (!r) throw new Error("This agent has no dialer account yet.");
  const { readSheet, locateRow, writeAccountStatus, writeRequestStatus } = await import("./sheets.server");
  const hit = locateRow(await readSheet(), r.sheet_row, r.agent_name);
  const sheetStatus = action === "pause" ? "paused" : action === "terminate" ? "terminated" : "active";
  if (hit) {
    await writeAccountStatus(hit.row, ACCOUNT_SHEET_LABEL[sheetStatus]);
    // Column G may still say Done from an older login/update request. This account
    // action is a new task for Justin and must not inherit that completed state.
    await writeRequestStatus(hit.row, "Request");
  }
  const now = new Date().toISOString();
  const status = deriveDialerStatus(r.status, hit?.username || r.dialer_username, sheetStatus);
  const { error: ue } = await admin.from("dialer_requests").update({
    status, account_action: action, account_action_at: now, request_status: "requested",
    changed_at: now, updated_at: now, ...(hit ? { sheet_row: hit.row } : {}),
  }).eq("id", r.id);
  if (ue) throw new Error(ue.message);
  await notifyAccountStatus(admin, r, action, { notifyJustin: true });
  return { ok: true, status, inSheet: !!hit };
}
