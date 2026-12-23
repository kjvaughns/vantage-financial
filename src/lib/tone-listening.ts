/** Browser-safe rules for the listened tone check: the coach hears only the Intro and Needs Analysis
 *  and compares the agent's voice to the stored tone benchmark built from the manager's model calls. */
import { clampScore, type PillarScores } from "./coach-scoring";

export const TONE_TAGS = ["authoritative", "assertive", "concerned", "confused", "playful"] as const;
export type ToneTag = (typeof TONE_TAGS)[number];
/** What a voice can sound like when it misses the tag the moment called for. */
export const TONE_MISSES = ["flat", "rushed", "unsure", "defensive"] as const;
export type HeardTone = ToneTag | (typeof TONE_MISSES)[number];

export type ToneSection = { heard: boolean; score: number; went_well: string; to_fix: string };
export type ToneMoment = { time_ms: number; section: "intro" | "needs_analysis"; expected: ToneTag; heard: HeardTone; line: string; note: string };
export type ListenedTone = { intro: ToneSection; needs_analysis: ToneSection; moments: ToneMoment[] };

const LATER_SECTIONS = new Set(["medical", "social", "bank", "close"]);
/** Listening stops a little after the last Needs Analysis question, never mid-sentence. */
export const LISTEN_TAIL_MS = 10_000;
/** Largest slice of a recording sent for listening; keeps server memory safe. */
export const MAX_LISTEN_BYTES = 10 * 1024 * 1024;
const CUTTABLE = new Set(["audio/webm", "video/webm", "audio/mpeg", "audio/ogg"]);
const FORMATS: Record<string, string> = { "audio/webm": "webm", "video/webm": "webm", "audio/mpeg": "mp3", "audio/ogg": "ogg", "audio/wav": "wav", "audio/x-wav": "wav", "audio/mp4": "mp4", "audio/x-m4a": "mp4", "audio/m4a": "mp4", "video/mp4": "mp4" };

export function listenFormat(mime: string): string | null {
  return FORMATS[mime.split(";")[0]?.trim().toLowerCase() ?? ""] ?? null;
}

/** Where listening ends: the start of the first section after Needs Analysis, or the whole call when none was reached. */
export function listenWindowMs(sections: { pillar: string; start_ms: number }[], durationMs: number): number {
  const later = sections.filter((s) => LATER_SECTIONS.has(s.pillar) && s.start_ms > 0).map((s) => s.start_ms);
  if (!later.length) return durationMs;
  return Math.min(durationMs, Math.min(...later) + LISTEN_TAIL_MS);
}

/** How many bytes from the start of the recording to send, or null when it cannot be listened to safely.
 *  Streamable formats are cut at the listening window; others must fit whole. */
export function listenBytes(input: { mime: string; totalBytes: number; windowMs: number; durationMs: number; maxBytes?: number }): number | null {
  const max = input.maxBytes ?? MAX_LISTEN_BYTES;
  const mime = input.mime.split(";")[0]?.trim().toLowerCase() ?? "";
  if (!listenFormat(mime) || input.totalBytes < 1024) return null;
  if (!CUTTABLE.has(mime)) return input.totalBytes <= max ? input.totalBytes : null;
  const share = input.durationMs > 0 ? Math.min(1, input.windowMs / input.durationMs) : 1;
  return Math.min(max, input.totalBytes, Math.max(64 * 1024, Math.ceil(input.totalBytes * share)));
}

const flat = (text: string) => text.toLowerCase().replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[^a-z0-9' ]+/g, " ").replace(/\s+/g, " ").trim();

/** Validate the listener's raw answer. Quoted lines that are not in the transcript are dropped, never shown. */
export function normalizeTone(raw: unknown, transcript: string): ListenedTone | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, any>;
  const section = (v: any): ToneSection => {
    const heard = !!v && v.heard === true && Number.isFinite(Number(v.score));
    return { heard, score: heard ? clampScore(v.score) : 0, went_well: heard ? String(v.went_well ?? "").slice(0, 600) : "", to_fix: heard ? String(v.to_fix ?? "").slice(0, 600) : "" };
  };
  const intro = section(r["intro"]);
  const needs = section(r["needs_analysis"]);
  if (!intro.heard && !needs.heard) return null;
  const source = flat(transcript);
  const moments: ToneMoment[] = (Array.isArray(r["moments"]) ? r["moments"] : [])
    .filter((m: any) => m && (m.section === "intro" || m.section === "needs_analysis") && (TONE_TAGS as readonly string[]).includes(m.expected)
      && ([...TONE_TAGS, ...TONE_MISSES] as string[]).includes(m.heard) && typeof m.note === "string" && m.note.trim())
    .slice(0, 8)
    .map((m: any) => {
      const line = typeof m.line === "string" && flat(m.line).length > 3 && source.includes(flat(m.line)) ? m.line.trim().slice(0, 240) : "";
      return { time_ms: Math.max(0, Math.round(Number(m.time_ms) || 0)), section: m.section, expected: m.expected, heard: m.heard, line, note: m.note.trim().slice(0, 400) };
    });
  return { intro, needs_analysis: needs, moments };
}

const join = (...parts: string[]) => parts.filter(Boolean).join(" ");

/** Replace the text-guessed Tonality with what was actually heard in the Intro and Needs Analysis.
 *  Sections the agent never performed or that could not be heard are left out; with nothing heard, scores stay as they were. */
export function applyListenedTone(pillars: PillarScores, tone: ListenedTone | null, opts: { affectSections?: boolean } = {}): PillarScores {
  if (!tone) return pillars;
  const parts = (["intro", "needs_analysis"] as const).filter((k) => tone[k].heard && pillars[k].status !== "not_attempted" && pillars[k].score !== null);
  if (!parts.length) return pillars;
  const score = clampScore(parts.reduce((a, k) => a + tone[k].score, 0) / parts.length);
  const label = { intro: "Intro", needs_analysis: "Needs Analysis" } as const;
  const out = { ...pillars };
  out.tonality = {
    ...pillars.tonality,
    status: "performed",
    score,
    evidence: `Scored by listening to your voice in the ${parts.map((k) => label[k]).join(" and ")}.`,
    went_well: join(...parts.map((k) => tone[k].went_well && `${label[k]}: ${tone[k].went_well}`)),
    to_fix: join(...parts.map((k) => tone[k].to_fix && `${label[k]}: ${tone[k].to_fix}`)),
  };
  for (const k of parts) {
    const p = pillars[k];
    out[k] = {
      ...p,
      score: opts.affectSections && p.score !== null ? Math.min(p.score, Math.max(tone[k].score, p.score - 2)) : p.score,
      went_well: join(p.went_well, tone[k].went_well && `Your voice: ${tone[k].went_well}`),
      to_fix: join(p.to_fix, tone[k].to_fix && `Your voice: ${tone[k].to_fix}`),
    };
  }
  return out;
}
