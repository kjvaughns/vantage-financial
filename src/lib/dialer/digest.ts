import { DIALER_SHEET_URL } from "./shared";

export type DigestRow = {
  agent_name: string; last_change: string; lead_types: string[]; states: string[];
  baseline_lead_types?: string[] | null; baseline_states?: string[] | null;
};

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const diff = (now: string[], before: string[]) => ({
  added: now.filter((x) => !before.includes(x)), removed: before.filter((x) => !now.includes(x)),
});
const pill = (t: string, kind: "add" | "remove" | "plain") => {
  const st = kind === "add" ? "background:#E8F5E9;color:#1B5E20" : kind === "remove" ? "background:#FDECEA;color:#B71C1C;text-decoration:line-through" : "background:#F6F1E3;color:#5C4A16";
  return `<span style="display:inline-block;${st};padding:3px 8px;border-radius:4px;margin:2px 4px 2px 0;font-size:13px;font-weight:bold">${kind === "add" ? "+ " : kind === "remove" ? "− " : ""}${esc(t)}</span>`;
};
const line = (label: string, body: string) =>
  `<tr><td style="padding:4px 12px 4px 0;color:#666;font-size:13px;vertical-align:top;width:110px">${label}</td><td style="padding:4px 0">${body}</td></tr>`;
const card = (title: string, inner: string) =>
  `<div style="border:1px solid #E5DCC3;border-radius:8px;padding:14px 16px;margin:0 0 12px"><div style="font-size:16px;font-weight:bold;margin:0 0 8px">${esc(title)}</div><table style="border-collapse:collapse">${inner}</table></div>`;
const heading = (t: string, n: number) =>
  `<h3 style="margin:24px 0 10px;font-size:14px;letter-spacing:1px;text-transform:uppercase;color:#9a7a2c;border-bottom:2px solid #C9A84C;padding-bottom:6px">${t} (${n})</h3>`;

export type AccountAction = "pause" | "resume" | "terminate";
export type ActionRow = { agent_name: string; account_action: AccountAction; dialer_username?: string | null };
const ACTION_TEXT: Record<AccountAction, { label: string; ask: string; color: string }> = {
  pause: { label: "Pause", ask: "Pause this agent's dialer login. Keep the account so it can be turned back on.", color: "#B26A00" },
  resume: { label: "Resume", ask: "Turn this agent's dialer login back on.", color: "#1B5E20" },
  terminate: { label: "Terminate", ask: "Delete this agent's dialer account.", color: "#B71C1C" },
};

export function buildAccountActionHtml(name: string, action: AccountAction, leadTypes: string[], states: string[], username: string | null) {
  const a = ACTION_TEXT[action];
  return `<div style="font-family:Arial,sans-serif;background:#ffffff;color:#111;padding:24px;max-width:640px">
    <h2 style="margin:0 0 6px">Dialer account: <span style="color:${a.color}">${a.label}</span></h2>
    <p style="margin:0 0 14px;color:#444">${esc(a.ask)} The Status column in the sheet is already set.</p>
    ${card(name, line("Action", pill(a.label, action === "resume" ? "add" : action === "terminate" ? "remove" : "plain")) +
      (username ? line("Username", `<code>${esc(username)}</code>`) : "") +
      line("Lead types", esc(leadTypes.join(", ") || "—")) + line("States", esc(states.join(", ") || "—")))}
    <p style="margin:20px 0 8px"><a href="${DIALER_SHEET_URL}" style="display:inline-block;background:#C9A84C;color:#000;text-decoration:none;font-weight:bold;padding:10px 18px;border-radius:6px">Open the dialer sheet</a></p></div>`;
}

export function buildDigestHtml(label: string, data: DigestRow[], actions: ActionRow[] = []) {
  const news = data.filter((r) => r.last_change === "new" || !r.baseline_states);
  const updates = data.filter((r) => !news.includes(r));
  const newHtml = news.map((r) => card(r.agent_name,
    line("Lead types", r.lead_types.map((t) => pill(t, "plain")).join("") || "—") +
    line("States", r.states.map((t) => pill(t, "plain")).join("") || "—"))).join("");
  const updHtml = updates.map((r) => {
    const lt = diff(r.lead_types, r.baseline_lead_types ?? []);
    const st = diff(r.states, r.baseline_states ?? []);
    let inner = "";
    if (lt.added.length) inner += line("Add lead types", lt.added.map((t) => pill(t, "add")).join(""));
    if (lt.removed.length) inner += line("Remove lead types", lt.removed.map((t) => pill(t, "remove")).join(""));
    if (st.added.length) inner += line("Add states", st.added.map((t) => pill(t, "add")).join(""));
    if (st.removed.length) inner += line("Remove states", st.removed.map((t) => pill(t, "remove")).join(""));
    if (!inner) inner = line("Changes", "No net change");
    inner += line("Now has", `<span style="font-size:13px;color:#444">${esc(r.lead_types.join(", "))} · ${esc(r.states.join(", "))}</span>`);
    return card(r.agent_name, inner);
  }).join("");
  return `<div style="font-family:Arial,sans-serif;background:#ffffff;color:#111;padding:24px;max-width:640px">
    <h2 style="margin:0 0 4px">Dialer support requests</h2>
    <p style="margin:0;color:#666">${esc(label)} · ${news.length} new login${news.length === 1 ? "" : "s"}, ${updates.length} update${updates.length === 1 ? "" : "s"}${actions.length ? `, ${actions.length} pause/terminate` : ""}</p>
    ${news.length ? heading("New dialer login requests", news.length) + newHtml : ""}
    ${updates.length ? heading("Dialer updates", updates.length) + updHtml : ""}
    ${actions.length ? heading("Pause / terminate", actions.length) + actions.map((r) => card(r.agent_name,
      line("Action", pill(ACTION_TEXT[r.account_action].label, r.account_action === "resume" ? "add" : r.account_action === "terminate" ? "remove" : "plain")) +
      (r.dialer_username ? line("Username", `<code>${esc(r.dialer_username)}</code>`) : ""))).join("") : ""}
    <p style="margin:24px 0 8px"><a href="${DIALER_SHEET_URL}" style="display:inline-block;background:#C9A84C;color:#000;text-decoration:none;font-weight:bold;padding:10px 18px;border-radius:6px">Open the dialer sheet</a></p>
    <p style="font-size:13px;color:#555">Add logins in the sheet — they appear in the portal automatically.<br><a href="${DIALER_SHEET_URL}" style="color:#9a7a2c">${DIALER_SHEET_URL}</a></p></div>`;
}
