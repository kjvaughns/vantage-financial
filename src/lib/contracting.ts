/** Browser-safe contracting constants and pure helpers (shared by UI, server and tests). */
export const CONTRACTING_STAGES = ["action_required", "submitted", "processing", "approved", "completed"] as const;
export type ContractingStage = (typeof CONTRACTING_STAGES)[number];

export const STAGE_LABEL: Record<ContractingStage, string> = {
  action_required: "Action Required",
  submitted: "Submitted",
  processing: "Processing",
  approved: "Approved",
  completed: "Verified & Completed",
};

export const REQUEST_TYPES = ["new_appointment", "comp_change", "release", "transfer", "other"] as const;
/** Comp/levels live in InsuraCloud: comp_change stays readable for history but is never offered for new requests. */
export const NEW_REQUEST_TYPES = ["new_appointment", "release", "transfer", "other"] as const;
export type RequestType = (typeof REQUEST_TYPES)[number];

/** Accept the way people normally paste a carrier website, while allowing only web links. */
export function carrierPortalHref(value: string | null | undefined): string | null {
  const input = value?.trim();
  if (!input) return null;
  const candidate = /^[a-z][a-z\d+.-]*:/i.test(input) ? input : `https://${input}`;
  try {
    const url = new URL(candidate);
    if ((url.protocol !== "https:" && url.protocol !== "http:") || !url.hostname) return null;
    return url.toString();
  } catch {
    return null;
  }
}

export function normalizeCarrierPortalUrl(value: string | null | undefined): string | null {
  if (!value?.trim()) return null;
  const normalized = carrierPortalHref(value);
  if (!normalized) throw new Error("Enter a valid carrier website, such as aflac.com or https://aflac.com");
  return normalized;
}

export const TYPE_LABEL: Record<RequestType, string> = {
  new_appointment: "New appointment",
  comp_change: "Comp change",
  release: "Release",
  transfer: "Transfer",
  other: "Other",
};

/** Request types that must name a carrier (mirrors create_contracting_request). */
export function requiresCarrier(type: RequestType): boolean {
  return type === "new_appointment" || type === "comp_change" || type === "release";
}

export const STUCK_AFTER_DAYS = 7;

type ReqLike = { stage: ContractingStage; updated_at: string; due_at: string | null; carrier_id: string | null };

/** Open (not completed) requests that are overdue, waiting on action, or untouched for STUCK_AFTER_DAYS. */
export function isPriority(r: ReqLike, now: Date = new Date()): boolean {
  if (r.stage === "completed") return false;
  if (r.due_at && new Date(r.due_at) < now) return true;
  if (r.stage === "action_required") return true;
  return now.getTime() - new Date(r.updated_at).getTime() > STUCK_AFTER_DAYS * 86_400_000;
}

export function summarize(requests: ReqLike[]) {
  const byStage = Object.fromEntries(CONTRACTING_STAGES.map((s) => [s, 0])) as Record<ContractingStage, number>;
  const outstandingByCarrier: Record<string, number> = {};
  for (const r of requests) {
    byStage[r.stage] += 1;
    if (r.stage !== "completed" && r.carrier_id) outstandingByCarrier[r.carrier_id] = (outstandingByCarrier[r.carrier_id] ?? 0) + 1;
  }
  return { byStage, outstandingByCarrier, open: requests.length - byStage.completed };
}
