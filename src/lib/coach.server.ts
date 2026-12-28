/** Server-only Call Coach helpers: Google Docs script import and AI scoring
 *  against the stored Gold Standard (scripts + reference call transcripts). */
import { PILLARS, applyQuoteCheck, normalizePillars, type PillarScores } from "@/lib/coach-scoring";

const DOCS_GATEWAY = "https://connector-gateway.lovable.dev/google_docs/v1";

export async function fetchGoogleDocText(docId: string): Promise<{ title: string; text: string }> {
  const lovable = process.env["LOVABLE_API_KEY"];
  const conn = process.env["GOOGLE_DOCS_API_KEY"];
  if (!lovable || !conn) throw new Error("Google Docs isn't connected yet.");
  const res = await fetch(`${DOCS_GATEWAY}/documents/${encodeURIComponent(docId)}?includeTabsContent=true`, {
    headers: { Authorization: `Bearer ${lovable}`, "X-Connection-Api-Key": conn },
  });
  if (!res.ok) {
    const body = await res.text();
    console.error(`Google Docs fetch failed [${res.status}]: ${body}`);
    throw new Error(`Couldn't read that Google Doc (${res.status}). Make sure it's in the connected Google account.`);
  }
  const doc = (await res.json()) as any;
  const bodies: any[] = [];
  const walkTabs = (tabs: any[]) => {
    for (const t of tabs ?? []) {
      if (t.documentTab?.body) bodies.push(t.documentTab.body);
      walkTabs(t.childTabs ?? []);
    }
  };
  if (Array.isArray(doc.tabs) && doc.tabs.length) walkTabs(doc.tabs);
  else if (doc.body) bodies.push(doc.body);
  const lines: string[] = [];
  const walk = (content: any[]) => {
    for (const el of content ?? []) {
      if (el.paragraph) {
        const t = (el.paragraph.elements ?? []).map((e: any) => e.textRun?.content ?? "").join("").replace(/\n$/, "");
        const style = el.paragraph.paragraphStyle?.namedStyleType ?? "";
        if (t.trim()) lines.push(style.startsWith("HEADING") || style === "TITLE" ? `\n## ${t.trim()}` : t);
      } else if (el.table) {
        for (const row of el.table.tableRows ?? []) for (const cell of row.tableCells ?? []) walk(cell.content);
      }
    }
  };
  for (const b of bodies) walk(b.content);
  return { title: String(doc.title ?? "Script"), text: lines.join("\n").trim() };
}

import { PLAIN_FEEDBACK_STYLE } from "./feedback-style";
import { CALL_FEEDBACK_INSTRUCTIONS, formatCallFeedback, type FeedbackPoint } from "./call-feedback";
import { ADVANCED_INTRO_GRADING, applyAdvancedIntroCheck } from "./advanced-intro";

export type CoachResult = {
  pillars: PillarScores;
  summary: string;
  improvements: string[];
  sections: { pillar: string; start_ms: number }[];
  saleOutcome: "sale" | "no_sale";
};

export type ScoreInput = {
  transcript: string;
  scripts: { title: string; content: string; leadType?: string | null }[];
  references: { title: string; transcript: string }[];
  rubricNotes: Record<string, string>;
  callType: string;
  /** Stored attempt difficulty, never inferred from editable recording titles. */
  difficulty?: string | null;
  /** Stored lead type of the call when known; the scripts for other lead types are left out. */
  leadType?: string | null;
  /** Sections this homework is meant to cover; others are optional. */
  expectedPillars?: string[];
};

/** The written scorecard model, chosen in a side-by-side check on past calls (close to the larger model's scores at about a fifth of the cost).
 *  Change it only together with another such check. */
export const SCORECARD_MODEL = "openai/gpt-6-sol";

/** Builds the scoring request. Everything that is the same for every call (rules, schema, Gold Standard) comes first and
 *  the call-specific notes and transcript come last, so the model can reuse its cached copy of the shared part. */
const LEAD_LABELS: Record<string, string> = { veteran: "Veteran", final_expense: "Final Expense" };

/** Scripts for this call: with a known lead type only that type's scripts (and untagged ones), otherwise all of them. */
export function scriptsForCall(scripts: ScoreInput["scripts"], leadType: string | null | undefined) {
  const matching = leadType ? scripts.filter((s) => !s.leadType || s.leadType === leadType) : scripts;
  const used = matching.length ? matching : scripts;
  return { used, mixed: new Set(used.map((s) => s.leadType).filter(Boolean)).size > 1 };
}

export function buildScoreRequest(input: ScoreInput) {
  const { used, mixed } = scriptsForCall(input.scripts, input.leadType);
  const scriptText = used.map((s) => `### ${s.title}${mixed && s.leadType ? ` (for ${LEAD_LABELS[s.leadType] ?? s.leadType} leads)` : ""}\n${s.content}`).join("\n\n").slice(0, 60000);
  const refText = input.references.map((r) => `### Model call: ${r.title}\n${r.transcript}`).join("\n\n").slice(0, 50000);
  const rubric = PILLARS.map((p) => `- ${p.key} (${p.label})${input.rubricNotes[p.key] ? `: a 10 looks like — ${input.rubricNotes[p.key]}` : ""}`).join("\n");

  const system = `You are the Vantage Financial call coach for final expense / veteran life insurance agents.
The GOLD STANDARD below (the official Vantage scripts and the manager's own model calls) is the single source of truth for how a call SHOULD go. Judge the agent ONLY against it — never against generic sales advice.
Think in two steps.
STEP 1 — MAP THE CALL: read the whole transcript and decide which script sections the agent actually performed. Roleplays often cover only part of the script (e.g. only medical + bank). For each pillar set status:
- "performed": the agent clearly ran this section.
- "partial": they started it but cut it short.
- "not_attempted": it never happened on this recording (including when the recording simply starts later or ends earlier).
Put a short quote or timestamp in "evidence" for your decision. Never assume a section happened off-recording.
STEP 2 — GRADE ONLY WHAT HAPPENED: score performed/partial pillars 1–10 (10 = matches the Gold Standard perfectly), comparing each ONLY to the matching section of the Gold Standard. For not_attempted pillars set score to 0 and leave went_well/to_fix/better_line empty — do NOT penalize them or mention them in improvements. Rapport, tonality and script are judged across whatever portion was performed.
The summary and top improvements must only cover sections that were performed.
Pillars:
${rubric}
Script (On Script): judge how closely the agent followed the Gold Standard script wording, order and key lines across the sections they performed — 10 = near word-for-word in the right order, low = ad-libbing, skipping key lines, or reading stage directions aloud. In better_line quote the script line they drifted furthest from.
Needs Analysis also checks BLAME SHIFT: when the client's current coverage has a gap, did the agent make clear it is not the client's fault (it's on the previous agent or how the policy was set up), in a helpful, reassuring tone? Name it in went_well or to_fix for needs_analysis.
IF YES vs IF NO: when the client already has personal life insurance (IF YES — beating price on a policy under 2 years, adding more coverage / Final Expense Inflation, or converting term), do NOT expect or penalize the agent for skipping IF NO steps (priority, beneficiary and name, why, or what stopped them before). Those IF NO steps only apply when the client has no coverage (or after the prepaid funeral rebuttal).
QUOTE CHECK: quoted_monthly is the monthly price of the plan the client agreed to. Agents often give several prices (a first option, then step-downs or a re-quote): use the price of the option the client finally accepted — never an option they turned down, the coverage amount, the price of their old policy, or their income or bills. solidified_monthly is the monthly price the agent states when they confirm or recap that plan afterward (the write-it-down or recap step); if they recap more than once, use the last one. Write both as digits with a dollar sign, like "$54.50", never in words. In quoted_line and solidified_line copy the exact transcript sentence each number came from. Use "" for any part that never happened, and never guess a number that was not said.
SALE OUTCOME: getting the bank IS the sale. Set bank_acquired to true when the client gives the payment details for the policy on the call — their bank routing and account number, or a card number the agent accepts for the draft. Naming the bank only ("I use Chase"), saying they have a card, or giving details the agent never takes down is not enough: set bank_acquired to false. In sale_outcome return "sale" whenever bank_acquired is true, even if the client still sounds unsure afterward, asks for something in writing, the recap is imperfect, or the recording ends right after. Also return "sale" when the client clearly agrees to buy or move ahead with a specific plan or application and the call reaches that close. Return "no_sale" when no bank or card details were given and the client declines, only asks for a quote, wants to think, asks for a callback or follow-up, hangs up, or the recording ends before they clearly agree. Judge this from what the client actually did, never from the Close score or how well the agent performed. When bank_acquired is true, the summary and feedback must treat the call as a sale the agent earned and still coach what to tighten up; never say the client did not buy.
Tonality: judge pace, confidence, energy and control as evidenced by wording, interruptions, filler and flow in the transcript.
For each pillar give: went_well (specific), to_fix (specific), better_line (an exact line from the Gold Standard script they should have said). Be direct and practical.
SUMMARY: 2 to 3 short, encouraging sentences about what happened and the main lesson. If the client hung up, say why only when the transcript supports it. Never invent a mistake or a successful close.
${CALL_FEEDBACK_INSTRUCTIONS}
IMPROVEMENTS: up to 3 items, each one short sentence that starts with an action ("Ask…", "Wait…", "Say…").
${PLAIN_FEEDBACK_STYLE}
The better_line stays an exact script line; everything else follows the writing rules above.
Also return sections: where each pillar starts in the call, using the [mm:ss] timestamps in the transcript, converted to milliseconds.
The first message starts with the GOLD STANDARD and ends with THIS CALL: any rules that apply only to this call, then the agent's transcript. Rules under THIS CALL apply on top of everything above.
advanced_intro: fill it in only when THIS CALL includes ADVANCED INTRO GRADING. Otherwise set outcome to "not_observed" and both quotes to "".`;
  const lead = input.leadType ? LEAD_LABELS[input.leadType] ?? input.leadType : "";
  const callRules = [
    lead ? `Lead type: ${lead}. Grade this call against the ${lead} script${input.leadType === "veteran" ? "" : "; the model calls are Veteran calls, so use them only for tone and flow, never for wording"}.` : "",
    !lead && mixed ? "The Gold Standard holds scripts for more than one lead type. Work out from the agent's opener which script this call follows, grade against that script only, take every better_line from it, and never fault the agent for lines that belong to the other script." : "",
    input.expectedPillars?.length ? `This is training homework that is expected to cover: ${input.expectedPillars.join(", ")}. If an expected section is not_attempted, add one short note at the end of the summary: "Missing from today's homework: …". Sections outside this list are optional.` : "",
    input.difficulty === "advanced" ? ADVANCED_INTRO_GRADING : "",
  ].filter(Boolean).join("\n");

  const gold = `GOLD STANDARD — SCRIPTS:\n${scriptText || "(none provided)"}\n\nGOLD STANDARD — MODEL CALLS:\n${refText || "(none provided)"}`;
  const call = `THIS CALL (${input.callType})\n${callRules ? `${callRules}\n` : ""}AGENT CALL TRANSCRIPT:\n${input.transcript.slice(0, 80000)}`;

  const pillarProps = Object.fromEntries(
    PILLARS.map((p) => [p.key, {
      type: "object",
      additionalProperties: false,
      properties: { status: { type: "string", enum: ["performed", "partial", "not_attempted"] }, evidence: { type: "string" }, score: { type: "integer" }, went_well: { type: "string" }, to_fix: { type: "string" }, better_line: { type: "string" } },
      required: ["status", "evidence", "score", "went_well", "to_fix", "better_line"],
    }]),
  );
  const schema = {
    type: "object",
    additionalProperties: false,
    properties: {
      pillars: { type: "object", additionalProperties: false, properties: pillarProps, required: PILLARS.map((p) => p.key) },
      summary: { type: "string" },
      sale_outcome: { type: "string", enum: ["sale", "no_sale"] },
      bank_acquired: { type: "boolean" },
      advanced_intro: { type: "object", additionalProperties: false, properties: { outcome: { type: "string", enum: ["hung_up", "unresolved", "recovered", "clean", "not_observed"] }, agent_quote: { type: "string" }, client_quote: { type: "string" } }, required: ["outcome", "agent_quote", "client_quote"] },
      did_right: { type: "array", items: { type: "object", additionalProperties: false, properties: { point: { type: "string" }, agent_quote: { type: "string" }, client_quote: { type: "string" }, next_time: { type: "string" } }, required: ["point", "agent_quote", "client_quote", "next_time"] } },
      did_wrong: { type: "array", items: { type: "object", additionalProperties: false, properties: { point: { type: "string" }, agent_quote: { type: "string" }, client_quote: { type: "string" }, next_time: { type: "string" } }, required: ["point", "agent_quote", "client_quote", "next_time"] } },
      quote_check: { type: "object", additionalProperties: false, properties: { quoted_monthly: { type: "string" }, quoted_line: { type: "string" }, solidified_monthly: { type: "string" }, solidified_line: { type: "string" } }, required: ["quoted_monthly", "quoted_line", "solidified_monthly", "solidified_line"] },
      improvements: { type: "array", items: { type: "string" } },
      sections: { type: "array", items: { type: "object", additionalProperties: false, properties: { pillar: { type: "string" }, start_ms: { type: "integer" } }, required: ["pillar", "start_ms"] } },
    },
    required: ["pillars", "summary", "sale_outcome", "bank_acquired", "did_right", "did_wrong", "quote_check", "improvements", "sections", "advanced_intro"],
  };
  return { system, gold, call, schema };
}

export async function scoreCall(input: ScoreInput): Promise<CoachResult> {
  if (!process.env["LOVABLE_API_KEY"]) throw new Error("AI isn't configured.");
  const request = buildScoreRequest(input);
  const { generateResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
  let text = "";
  try {
    const res = await generateResponse({
      model: SCORECARD_MODEL,
      instructions: request.system,
      // The breakpoint lets the model reuse its cached copy of the rules and Gold Standard; without it every call is billed as new.
      input: [{ role: "user", content: [{ type: "input_text", text: request.gold, prompt_cache_breakpoint: { mode: "explicit" } }, { type: "input_text", text: request.call }] }],
      text: { format: { type: "json_schema", name: "call_review", schema: request.schema, strict: true } },
      // One cached copy per set of scripts, so Veteran and Final Expense calls never evict each other.
      prompt_cache_key: `call-coach-scorecard-${input.leadType ?? "any"}`,
    } as any);
    for (const item of (res as any).output ?? []) {
      if (item.type === "message") for (const c of item.content ?? []) if (c.type === "output_text") text += c.text;
    }
  } catch (e) {
    if (e instanceof GatewayError) {
      console.error("Coach scoring failed", e.code, e.httpStatus, e.ids);
      if (e.httpStatus === 429) throw new Error("AI is busy right now. Try again in a minute.");
      if (e.httpStatus === 402) throw new Error("AI credits are used up. Add credits in workspace settings.");
      throw new Error(`AI scoring failed (${e.httpStatus ?? e.code}).`);
    }
    throw e;
  }
  return parseScoreResult(text, input);
}

/** Getting the client's bank or card details counts as a sale, whatever else the call decided. */
export function saleOutcomeFor(outcome: unknown, bankAcquired: unknown): "sale" | "no_sale" {
  return bankAcquired === true || outcome === "sale" ? "sale" : "no_sale";
}

/** Turns the model's JSON answer into a scorecard, applying the deterministic quote and Advanced intro checks. */
export function parseScoreResult(text: string, input: Pick<ScoreInput, "transcript" | "difficulty">): CoachResult {
  let parsed: any = {};
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("AI returned an unreadable review. Try again.");
  }
  const checked = applyQuoteCheck(normalizePillars(parsed.pillars), parsed.quote_check, input.transcript);
  const improvements = (Array.isArray(parsed.improvements) ? parsed.improvements : []).slice(0, 3).map((s: unknown) => String(s).slice(0, 600));
  if (checked.mismatch) improvements.unshift(checked.pillars.close.to_fix.split(" — ")[0] + " — confirm the same amount you quoted.");
  const feedbackPoints = (value: unknown): FeedbackPoint[] => Array.isArray(value) ? value.filter((p): p is FeedbackPoint =>
    !!p && typeof p.point === "string" && typeof p.agent_quote === "string" && typeof p.client_quote === "string" && typeof p.next_time === "string") : [];
  return {
    pillars: applyAdvancedIntroCheck(checked.pillars, input.difficulty, parsed.advanced_intro, input.transcript),
    summary: formatCallFeedback(String(parsed.summary ?? ""), feedbackPoints(parsed.did_right), feedbackPoints(parsed.did_wrong), input.transcript),
    improvements: improvements.slice(0, 3),
    saleOutcome: saleOutcomeFor(parsed.sale_outcome, parsed.bank_acquired),
    sections: (Array.isArray(parsed.sections) ? parsed.sections : [])
      .filter((s: any) => s && typeof s.pillar === "string")
      .map((s: any) => ({ pillar: String(s.pillar), start_ms: Math.max(0, Number(s.start_ms) || 0) })),
  };
}

export function timedTranscript(segments: { start: number; text: string; speaker?: string | null }[]): string {
  return segments
    .map((s) => {
      const t = Math.floor(s.start / 1000);
      return `[${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}] ${s.speaker ? `${s.speaker}: ` : ""}${s.text}`;
    })
    .join("\n");
}
