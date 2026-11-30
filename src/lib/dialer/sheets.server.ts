import { DIALER_SHEET_ID, deriveDialerStatus, normalizeAccountStatus, normalizeRequestStatus } from "./shared";

async function notifyRequestStatus(admin: any, r: any, st: "in_progress" | "done") {
  try {
    const { data: prof } = await admin.from("profiles").select("email, first_name").eq("id", r.user_id).maybeSingle();
    if (!prof?.email) return;
    const { sendEmail } = await import("@/lib/email/dispatch.server");
    await sendEmail({
      template: st === "done" ? "dialer-request-completed" : "dialer-request-in-progress",
      to: prof.email, toName: r.agent_name, profileId: r.user_id,
      sendKey: `${r.user_id}:${st}:${Date.now()}`, ignorePrefs: true,
      context: { first_name: prof.first_name ?? r.agent_name.split(" ")[0], dialer_lead_types: (r.lead_types ?? []).join(", "), dialer_states: (r.states ?? []).join(", ") } as any,
    });
  } catch (e) { console.warn("[dialer] status email failed", e); }
}

const GATEWAY_URL = "https://connector-gateway.lovable.dev/google_sheets/v4";

function headers() {
  const lovable = process.env["LOVABLE_API_KEY"];
  const conn = process.env["GOOGLE_SHEETS_API_KEY"];
  if (!lovable || !conn) throw new Error("Google Sheets connection is not configured");
  return { Authorization: `Bearer ${lovable}`, "X-Connection-Api-Key": conn, "Content-Type": "application/json" };
}

async function call(path: string, init?: RequestInit) {
  const res = await fetch(`${GATEWAY_URL}/spreadsheets/${DIALER_SHEET_ID}${path}`, { ...init, headers: headers() });
  if (!res.ok) {
    const body = await res.text();
    console.error(`[dialer] Sheets request failed [${res.status}]: ${body}`);
    throw new Error(`Google Sheets request failed [${res.status}]`);
  }
  return res.json();
}

export type SheetRow = { row: number; name: string; leadTypes: string; states: string; username: string; password: string; requestStatus: string; accountStatus: string };

// Layout: A Agent Name, B Status, C Lead Types, D States, E Username, F Password, G New Request.
const toRow = (row: number, v: string[]): SheetRow => ({
  row, name: (v[0] ?? "").trim(), accountStatus: (v[1] ?? "").trim(), leadTypes: v[2] ?? "", states: v[3] ?? "",
  username: (v[4] ?? "").trim(), password: v[5] ?? "", requestStatus: (v[6] ?? "").trim(),
});

export async function readSheet(): Promise<SheetRow[]> {
  const json = await call(`/values/Sheet1!A2:G2000`);
  const values: string[][] = json.values ?? [];
  return values.map((v, i) => toRow(i + 2, v));
}

export async function readRow(row: number): Promise<SheetRow | null> {
  const json = await call(`/values/Sheet1!A${row}:G${row}`);
  const v: string[] = json.values?.[0] ?? [];
  return v.length ? toRow(row, v) : null;
}

export async function writeRequestRow(row: number, name: string, leadTypes: string, states: string) {
  await call(`/values/Sheet1!A${row}?valueInputOption=USER_ENTERED`, { method: "PUT", body: JSON.stringify({ values: [[name]] }) });
  await call(`/values/Sheet1!C${row}:D${row}?valueInputOption=USER_ENTERED`, { method: "PUT", body: JSON.stringify({ values: [[leadTypes, states]] }) });
  await writeRequestStatus(row, "Request");
}

/** Column B "Status" — Active / Pause / Delete. */
export async function writeAccountStatus(row: number, label: string) {
  await call(`/values/Sheet1!B${row}?valueInputOption=USER_ENTERED`, { method: "PUT", body: JSON.stringify({ values: [[label]] }) });
}

/** Column G "New Request" — the status Justin moves Requested → In Progress → Done. */
export async function writeRequestStatus(row: number, status: string) {
  await call(`/values/Sheet1!G${row}?valueInputOption=USER_ENTERED`, { method: "PUT", body: JSON.stringify({ values: [[status]] }) });
}

export async function appendRequestRow(name: string, leadTypes: string, states: string): Promise<number> {
  const json = await call(`/values/Sheet1!A:G:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`, {
    method: "POST",
    body: JSON.stringify({ values: [[name, "Active", leadTypes, states, "", "", "Request"]] }),
  });
  const range: string = json.updates?.updatedRange ?? "";
  const m = range.match(/!A(\d+)/);
  if (!m) throw new Error("Could not determine new sheet row");
  return Number(m[1]);
}

/** Find the agent's row: trust stored row if the name still matches, else search by name. */
export function locateRow(rows: SheetRow[], storedRow: number | null, name: string): SheetRow | undefined {
  const n = name.trim().toLowerCase();
  const byStored = storedRow ? rows.find((r) => r.row === storedRow) : undefined;
  if (byStored && byStored.name.toLowerCase() === n) return byStored;
  return rows.find((r) => r.name.toLowerCase() === n);
}

/** Pull logins from the sheet into the database (no passwords stored). */
export async function syncFromSheet(admin: any) {
  const [rows, { data: reqs, error }] = await Promise.all([
    readSheet(),
    admin.from("dialer_requests").select("id, user_id, agent_name, sheet_row, dialer_username, has_password, status, request_status, lead_types, states"),
  ]);
  if (error) throw error;
  let updated = 0;
  for (const r of reqs ?? []) {
    const hit = locateRow(rows, r.sheet_row, r.agent_name);
    const username = hit?.username || null;
    const hasPw = !!hit?.password;
    const status = deriveDialerStatus(r.status, username, hit ? normalizeAccountStatus(hit.accountStatus) : null);
    if (status !== r.status && (status === "paused" || status === "terminated" || r.status === "paused" || r.status === "terminated")) {
      const { notifyAccountStatus } = await import("./account.server");
      await notifyAccountStatus(admin, r, status === "paused" ? "pause" : status === "terminated" ? "terminate" : "resume", { notifyJustin: false });
    }
    const sheetRow = hit?.row ?? r.sheet_row;
    const reqStatus = hit ? normalizeRequestStatus(hit.requestStatus) : r.request_status;
    if (reqStatus !== r.request_status && (reqStatus === "in_progress" || reqStatus === "done")) {
      await notifyRequestStatus(admin, r, reqStatus);
    }
    if (username !== r.dialer_username || hasPw !== r.has_password || status !== r.status || sheetRow !== r.sheet_row || reqStatus !== r.request_status) {
      await admin.from("dialer_requests").update({
        dialer_username: username, has_password: hasPw, status, sheet_row: sheetRow, request_status: reqStatus,
        last_synced_at: new Date().toISOString(),
        ...(status !== r.status && ["paused", "terminated"].some((x) => x === status || x === r.status) ? { account_action: status === "paused" ? "pause" : status === "terminated" ? "terminate" : "resume", account_action_at: new Date().toISOString() } : {}),
      }).eq("id", r.id);
      updated++;
    }
  }
  return { updated, total: reqs?.length ?? 0 };
}

/** Admin: write name, lead types, states, username, password (Status column left alone). */
export async function writeFullRow(row: number, v: [string, string, string, string, string]) {
  await call(`/values/Sheet1!A${row}?valueInputOption=RAW`, { method: "PUT", body: JSON.stringify({ values: [[v[0]]] }) });
  await call(`/values/Sheet1!C${row}:F${row}?valueInputOption=RAW`, { method: "PUT", body: JSON.stringify({ values: [v.slice(1)] }) });
}

export async function appendFullRow(v: [string, string, string, string, string]): Promise<number> {
  const json = await call(`/values/Sheet1!A:F:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
    method: "POST", body: JSON.stringify({ values: [[v[0], "Active", ...v.slice(1)]] }),
  });
  const m = String(json.updates?.updatedRange ?? "").match(/!A(\d+)/);
  if (!m) throw new Error("Could not determine new sheet row");
  return Number(m[1]);
}
