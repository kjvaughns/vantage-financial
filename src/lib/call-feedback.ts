export type FeedbackPoint = {
  point: string;
  agent_quote: string;
  client_quote: string;
  next_time: string;
};

export const CALL_FEEDBACK_INSTRUCTIONS = `AFTER-CALL COACHING — for EVERY call, including successful closes:
Return did_right and did_wrong, each with up to 4 specific moments from sections actually performed.
Encourage the good: explain what you did right and why it helped. Coach the bad: explain what you did wrong, how the client responded, and what to do next time.
Each item has point (1–2 short, plain sentences talking to "you"), agent_quote and client_quote (short EXACT excerpts copied from the transcript, without speaker labels or timestamps), and next_time (one practical action for a correction; empty for praise).
Use both sides of the exchange whenever the transcript contains them. Leave a quote empty when no relevant line exists. NEVER invent quotes, client reactions, mistakes, repetition counts or off-record actions.
Tie coaching to the supplied Gold Standard, not generic sales opinions. A taught objection response and returning to the script are not automatically wrong. Distinguish saying it once from repeating it without addressing what the client said.
Closing is worth encouragement, but does not erase mistakes. A hangup does not mean everything was wrong. If no clear mistake is supported, return an empty did_wrong array; do not manufacture a fault to fill the list. Short or incomplete recordings may have fewer points.
Do not repeat the same point in both lists. The summary is a short, encouraging introduction; the two lists carry the detailed coaching.`;

function normalize(text: string): string {
  return text.toLowerCase().replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
}

/** Quotes are shown only when they occur in the recorded transcript. */
export function formatCallFeedback(summary: string, right: FeedbackPoint[], wrong: FeedbackPoint[], transcript: string): string {
  const source = normalize(transcript);
  const quote = (value: string) => value.trim() && source.includes(normalize(value)) ? value.trim() : "";
  const list = (points: FeedbackPoint[]) => points.slice(0, 4).filter(p => p.point.trim()).map(p => {
    const agent = quote(p.agent_quote);
    const client = quote(p.client_quote);
    return `- ${p.point.trim()}${agent ? ` You said: “${agent}”.` : ""}${client ? ` The client said: “${client}”.` : ""}${p.next_time.trim() ? ` Next time: ${p.next_time.trim()}` : ""}`;
  });
  const good = list(right);
  const bad = list(wrong);
  return [summary.trim(), "What you did right", ...(good.length ? good : ["- There is not enough recorded conversation to point to a clear strength yet."]), "What you did wrong", ...(bad.length ? bad : ["- No clear mistake was found in the recorded sections. Keep using what worked."])].join("\n\n");
}

/** Existing paragraph-only reviews stay readable without being re-scored. */
export function splitCallFeedback(summary: string): { intro: string; right: string[]; wrong: string[] } | null {
  const parts = summary.split(/\n\nWhat you did right\n\n/);
  if (parts.length !== 2) return null;
  const sections = (parts[1] ?? "").split(/\n\nWhat you did wrong\n\n/);
  if (sections.length !== 2) return null;
  const bullets = (text: string) => text.split(/\n\n/).filter(line => line.startsWith("- ")).map(line => line.slice(2));
  return { intro: parts[0] ?? "", right: bullets(sections[0] ?? ""), wrong: bullets(sections[1] ?? "") };
}