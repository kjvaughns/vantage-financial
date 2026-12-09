/** Browser-safe rules for the Sales & Compliance Vault script meter. */
export type ChecklistItem = { id: string; label: string; guidance: string; required: boolean; sort: number; active: boolean };
export type ItemResult = { item_id: string; met: boolean; timestamp_ms: number | null; evidence: string };
export type ScoreBand = "green" | "amber" | "red";

/** Score = share of active items met. Missing one required item caps at Amber, two or more is Red. */
export function computeScriptScore(items: Pick<ChecklistItem, "id" | "required">[], results: ItemResult[]): { score: number; band: ScoreBand; missedRequired: number } {
  if (!items.length) return { score: 0, band: "red", missedRequired: 0 };
  const byId = new Map(results.map((r) => [r.item_id, r]));
  const met = items.filter((i) => byId.get(i.id)?.met).length;
  const missedRequired = items.filter((i) => i.required && !byId.get(i.id)?.met).length;
  const score = Math.round((met / items.length) * 100);
  let band: ScoreBand = score >= 85 ? "green" : score >= 60 ? "amber" : "red";
  if (missedRequired >= 2) band = "red";
  else if (missedRequired === 1 && band === "green") band = "amber";
  return { score, band, missedRequired };
}

const clean = (s: string) => s.trim().replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "Unknown";

/** Download name: Agent_Client_State_Date.ext */
export function saleFileName(agent: string, client: string, state: string, date: string, ext: string) {
  return `${clean(agent)}_${clean(client)}_${clean(state)}_${date}.${ext.replace(/^\./, "") || "mp3"}`;
}

export const BAND_LABEL: Record<ScoreBand, string> = { green: "Compliant", amber: "Review", red: "At risk" };

export const US_STATES = "AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" ");

export function fileExt(name: string, mime?: string | null) {
  const m = name.match(/\.([a-z0-9]{2,5})$/i)?.[1];
  if (m) return m.toLowerCase();
  const map: Record<string, string> = { "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/wav": "wav", "audio/webm": "webm", "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" };
  return map[mime ?? ""] ?? "mp3";
}
