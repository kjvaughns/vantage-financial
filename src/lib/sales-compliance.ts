/** Browser-safe rules for the Sales & Compliance Vault script meter. */
import { US_STATE_ABBRS } from "./us-states";

export type ChecklistItem = { id: string; label: string; guidance: string; required: boolean; sort: number; active: boolean };
export type ItemResult = { item_id: string; met: boolean; /** Mostly done but not complete: half credit. */ partial?: boolean; timestamp_ms: number | null; evidence: string };
export type ScoreBand = "green" | "amber" | "red";

/** Held carriers remain selectable for recording an existing sale, with a warning. */
export function saleCarrierOptions(carriers: { id: string; name: string; status: string }[]) {
  return carriers
    .filter((carrier) => carrier.status === "active" || carrier.status === "on_hold")
    .map((carrier) => ({ ...carrier, onHold: carrier.status === "on_hold" }));
}

/** Score = share of active items met (partial = half credit). A partially done required item keeps a call out of Green; missing one required item caps at Amber, two or more is Red. */
export function computeScriptScore(items: Pick<ChecklistItem, "id" | "required">[], results: ItemResult[]): { score: number; band: ScoreBand; missedRequired: number } {
  if (!items.length) return { score: 0, band: "red", missedRequired: 0 };
  const byId = new Map(results.map((r) => [r.item_id, r]));
  const isPartial = (id: string) => { const r = byId.get(id); return !!r && !r.met && !!r.partial; };
  const met = items.filter((i) => byId.get(i.id)?.met).length + 0.5 * items.filter((i) => isPartial(i.id)).length;
  const missedRequired = items.filter((i) => i.required && !byId.get(i.id)?.met && !isPartial(i.id)).length;
  const partialRequired = items.filter((i) => i.required && isPartial(i.id)).length;
  const score = Math.round((met / items.length) * 100);
  let band: ScoreBand = score >= 85 ? "green" : score >= 60 ? "amber" : "red";
  if (missedRequired >= 2) band = "red";
  else if ((missedRequired === 1 || partialRequired > 0) && band === "green") band = "amber";
  return { score, band, missedRequired };
}

const clean = (s: string) => s.trim().replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "Unknown";

/** Download name: Agent_Client_State_Date.ext */
export function saleFileName(agent: string, client: string, state: string, date: string, ext: string) {
  return `${clean(agent)}_${clean(client)}_${clean(state)}_${date}.${ext.replace(/^\./, "") || "mp3"}`;
}

export const BAND_LABEL: Record<ScoreBand, string> = { green: "Compliant", amber: "Review", red: "At risk" };

export const US_STATES = US_STATE_ABBRS;

export function fileExt(name: string, mime?: string | null) {
  const m = name.match(/\.([a-z0-9]{2,5})$/i)?.[1];
  if (m) return m.toLowerCase();
  const map: Record<string, string> = { "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/wav": "wav", "audio/webm": "webm", "video/mp4": "mp4", "video/webm": "webm", "video/quicktime": "mov" };
  return map[mime ?? ""] ?? "mp3";
}
