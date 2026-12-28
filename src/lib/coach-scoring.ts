/** Browser-safe Call Coach scoring helpers (pillars, weights, overall score). */

export const PILLARS = [
  { key: "intro", label: "Intro" },
  { key: "needs_analysis", label: "Needs Analysis" },
  { key: "medical", label: "Medical" },
  { key: "social", label: "Social" },
  { key: "bank", label: "Bank" },
  { key: "close", label: "Close" },
  { key: "rapport", label: "Rapport" },
  { key: "tonality", label: "Tonality" },
  { key: "script", label: "On Script" },
] as const;

export type PillarKey = (typeof PILLARS)[number]["key"];

export type PillarStatus = "performed" | "partial" | "not_attempted";

export type PillarScore = {
  /** null when the agent never attempted this section — it isn't graded. */
  score: number | null;
  status: PillarStatus;
  /** Short transcript evidence the grader used to decide the status. */
  evidence?: string;
  went_well: string;
  to_fix: string;
  better_line: string;
};

export type PillarScores = Record<PillarKey, PillarScore>;

export const DEFAULT_WEIGHT = 1;

/** AI practice calls shorter than this are saved without a scorecard until someone asks for one. */
export const AUTO_SCORE_MIN_SECONDS = 300;
/** Review status of a saved practice call that was never sent for scoring. */
export const NOT_SCORED = "not_scored";

/** Only practice calls of five minutes or more are scored on their own; shorter ones wait for "Score this call". */
export function autoScoresPractice(durationSeconds: number | null | undefined): boolean {
  return (durationSeconds ?? 0) >= AUTO_SCORE_MIN_SECONDS;
}

/** True when nothing more will happen to a review without someone acting. */
export function reviewSettled(status: string | null | undefined): boolean {
  return status === "done" || status === "failed" || status === NOT_SCORED;
}

/** Vantage default scoring emphasis: Intro, Needs Analysis and Tonality matter most (per KJ's training). */
export const DEFAULT_WEIGHTS: Record<PillarKey, number> = {
  intro: 3,
  needs_analysis: 3,
  tonality: 3,
  medical: 1,
  social: 1,
  bank: 1,
  close: 1,
  rapport: 1,
  script: 1,
};

/** Clamp to an integer 1–10. Non-numbers become 1. */
export function clampScore(n: unknown): number {
  const v = typeof n === "number" ? n : Number(n);
  if (!Number.isFinite(v)) return 1;
  return Math.min(10, Math.max(1, Math.round(v)));
}

/** Weighted average of pillar scores scaled to 0–100. Missing/invalid weights count as 1; zero weights are excluded. */
export function overallScore(scores: Partial<Record<PillarKey, { score: number | null; status?: string }>>, weights: Partial<Record<string, number>> = {}): number {
  let total = 0;
  let weightSum = 0;
  for (const p of PILLARS) {
    const s = scores[p.key] as { score: number | null; status?: string } | undefined;
    if (!s || s.status === "not_attempted" || typeof s.score !== "number") continue;
    const raw = weights[p.key];
    const w = typeof raw === "number" && Number.isFinite(raw) && raw >= 0 ? raw : DEFAULT_WEIGHTS[p.key] ?? DEFAULT_WEIGHT;
    if (w === 0) continue;
    total += clampScore(s.score) * w;
    weightSum += w;
  }
  if (!weightSum) return 0;
  return Math.round((total / weightSum) * 10);
}

/** Normalize raw AI output into a complete PillarScores object. */
export function normalizePillars(raw: unknown): PillarScores {
  const src = (raw && typeof raw === "object" ? raw : {}) as Record<string, any>;
  const out = {} as PillarScores;
  for (const p of PILLARS) {
    const r = src[p.key] ?? {};
    const status: PillarStatus = r.status === "not_attempted" || r.status === "partial" ? r.status : "performed";
    out[p.key] = {
      status,
      score: status === "not_attempted" ? null : clampScore(r.score),
      evidence: String(r.evidence ?? "").slice(0, 600),
      went_well: String(r.went_well ?? "").slice(0, 1200),
      to_fix: String(r.to_fix ?? "").slice(0, 1200),
      better_line: String(r.better_line ?? "").slice(0, 1200),
    };
  }
  return out;
}

export function scoreTone(n: number, outOf = 10): "green" | "amber" | "red" {
  const pct = n / outOf;
  return pct >= 0.8 ? "green" : pct >= 0.6 ? "amber" : "red";
}

/** The script sections a training day can assign as homework; delivery pillars are always judged. */
export const SCRIPT_SECTIONS: PillarKey[] = ["intro", "needs_analysis", "medical", "social", "bank", "close"];
const DELIVERY: PillarKey[] = ["rapport", "tonality", "script"];

/** Expected pillars for a training day's saved sections; none saved means the full call. */
export function expectedPillarsForSections(sections: readonly string[] | null | undefined): PillarKey[] {
  const picked = SCRIPT_SECTIONS.filter((k) => sections?.includes(k));
  return picked.length ? [...picked, ...DELIVERY] : PILLARS.map((p) => p.key);
}

/** Older reviews with no linked training day: infer the sections from weekday words in the title.
 *  Monday: Intro + Needs Analysis. Tuesday: + Medical + Social. Later days: the full call. */
export function expectedPillarsForDay(label: string | null | undefined): PillarKey[] {
  const t = (label ?? "").toLowerCase();
  if (/\bmon(day)?\b/.test(t)) return expectedPillarsForSections(["intro", "needs_analysis"]);
  if (/\btue(s|sday)?\b/.test(t)) return expectedPillarsForSections(["intro", "needs_analysis", "medical", "social"]);
  return PILLARS.map((p) => p.key);
}

/** Expected sections for a review: on-demand practice has no assignment, a linked training day's saved sections decide
 *  (whatever the day is called), and only reviews with no linked day fall back to their title. */
export function expectedPillarsForReview(r: { source: string; title: string | null; day?: { sections: readonly string[] | null } | null; practiceOnly?: boolean }): PillarKey[] | undefined {
  if (!["homework", "voice_practice"].includes(r.source) || r.practiceOnly) return undefined;
  return r.day ? expectedPillarsForSections(r.day.sections) : expectedPillarsForDay(r.title);
}

type Amount = { cents: number; monthly: boolean };

/** Every dollar amount in a piece of text, noting which ones are stated as a monthly price. */
export function amountsIn(text: string): Amount[] {
  const out: Amount[] = [];
  const re = /\$?\s?(\d[\d,]*(?:\.\d{1,2})?)(?:\s*dollars?(?:\s*(?:and\s*)?(\d{1,2})\s*cents?)?)?(\s*(?:\/\s*mo\b|(?:a|per|each|every)\s+month|monthly|\/\s*month))?/gi;
  for (const m of text.matchAll(re)) {
    const cents = Math.round(Number((m[1] ?? "").replace(/,/g, "")) * 100) + Number(m[2] ?? 0);
    if (Number.isFinite(cents) && cents > 0) out.push({ cents, monthly: !!m[3] });
  }
  return out;
}

/** Parse a monthly premium like "$54.50", "54.5", "54 dollars and 50 cents" or "$20,000 at $55 a month" into cents.
 *  Null when absent, or when several amounts are given and none is clearly the monthly price. */
export function premiumCents(raw: unknown): number | null {
  if (typeof raw === "number") return Number.isFinite(raw) && raw > 0 ? Math.round(raw * 100) : null;
  const found = amountsIn(String(raw ?? ""));
  const distinct = (list: Amount[]) => [...new Set(list.map((a) => a.cents))];
  const all = distinct(found);
  if (all.length <= 1) return all[0] ?? null;
  const monthly = distinct(found.filter((a) => a.monthly));
  return monthly.length === 1 ? monthly[0] ?? null : null;
}

/** True only when both the quoted and solidified monthly premiums are known and differ. */
export function premiumMismatch(quoted: unknown, solidified: unknown): boolean {
  const a = premiumCents(quoted), b = premiumCents(solidified);
  return a !== null && b !== null && a !== b;
}

/** Highest Close score allowed when the solidified premium doesn't match the quote. */
export const MISMATCH_CLOSE_CAP = 5;

export type QuoteCheck = { quoted_monthly?: unknown; solidified_monthly?: unknown; quoted_line?: unknown; solidified_line?: unknown };

const dollars = (cents: number) => `$${cents % 100 ? (cents / 100).toFixed(2) : cents / 100}`;

/** Flag and deduct a quote/solidification mismatch on the Close pillar; ungraded Close stays ungraded.
 *  Each price falls back to the transcript line it was taken from when the price itself is unreadable, and with a
 *  transcript both prices must actually have been said on the call, so a misread number never costs the agent points. */
export function applyQuoteCheck(pillars: PillarScores, check: QuoteCheck | null | undefined, transcript?: string): { pillars: PillarScores; mismatch: boolean } {
  const close = pillars.close;
  const said = transcript === undefined ? null : new Set(amountsIn(transcript).map((a) => a.cents));
  const read = (value: unknown, line: unknown) => {
    const cents = premiumCents(value) ?? premiumCents(line);
    return cents !== null && (!said || said.has(cents)) ? cents : null;
  };
  const quoted = read(check?.quoted_monthly, check?.quoted_line);
  const solidified = read(check?.solidified_monthly, check?.solidified_line);
  if (quoted === null || solidified === null || quoted === solidified || close.status === "not_attempted" || close.score === null) return { pillars, mismatch: false };
  const note = `Quoted ${dollars(quoted)}/mo but solidified ${dollars(solidified)}/mo — the numbers must match.`;
  return { mismatch: true, pillars: { ...pillars, close: { ...close, score: Math.min(close.score, MISMATCH_CLOSE_CAP), to_fix: close.to_fix ? `${note} ${close.to_fix}` : note } } };
}

/** Lead type a script title names ("VANTAGE VET SCRIPT", "FEX OBJECTION SHEET"); null when it names neither. */
export function scriptLeadType(title: string): "veteran" | "final_expense" | null {
  if (/\bvet(eran)?s?\b/i.test(title)) return "veteran";
  if (/\bfex\b|final\s+expense/i.test(title)) return "final_expense";
  return null;
}
