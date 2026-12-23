import type { PillarScores } from "./coach-scoring";

export const ADVANCED_INTRO_GRADING = `ADVANCED INTRO GRADING (only the stored Advanced difficulty):
Judge the official opener AND how you handled the client's actual opening pushback. Reciting the right words alone does not earn a good Intro score. A later close does not erase an earlier mistake.
Look for a short, clear explanation of who you are and why you called, steady handling of interruptions, an answer to the actual concern, and the client's clear willingness to continue. Do not invent audio tone from text. One "um", an accent, a speech-recognition error, or a rude client is not by itself a failure. Following the taught script and returning to it after answering an objection is correct; repeating it while ignoring an unanswered concern is not.
Return advanced_intro with outcome and short exact agent_quote/client_quote excerpts supporting that outcome, without labels or timestamps:
- hung_up: the client ends the call DURING the intro because the agent did not fix a weak opener or objection after a warning. Intro 1–3.
- unresolved: the agent skips past an unanswered opening objection or keeps repeating without clearing it up. Intro 1–5, even if the call later closes.
- recovered: the opener or objection handling was weak, but the agent fixes it and the client clearly agrees to continue. Intro 1–7; praise the recovery while explaining the earlier mistake.
- clean: clear opener, actual concerns handled and permission earned without a material intro mistake. Intro 8–10 when it matches the Gold Standard. Do not require a quota of objections if the recording contains fewer.
- not_observed: no intro is recorded, or there is not enough evidence to classify its outcome. Preserve the normal performed/partial/not_attempted rules, never assume a hangup from silence or a cut-off recording.
A hangup later at Social or banking is NOT an intro hangup. Cite the real exchange in the What you did right / What you did wrong bullets. Never lower Intro just because the client is irritated, confused, suspicious or rushed.`;

const CAPS = { hung_up: 3, unresolved: 5, recovered: 7 } as const;
const NOTES = {
  hung_up: "The client ended the call during your intro after your answer did not fix their concern.",
  unresolved: "You moved on without clearing up the client's opening concern.",
  recovered: "You recovered and earned permission to continue, but your intro needed a correction first.",
} as const;

/** Only transcript-backed Advanced outcomes can cap an attempted Intro; other pillars stay unchanged. */
export function applyAdvancedIntroCheck(pillars: PillarScores, difficulty: unknown, assessment: unknown, transcript: string): PillarScores {
  if (difficulty !== "advanced" || pillars.intro.score === null || pillars.intro.status === "not_attempted") return pillars;
  if (!assessment || typeof assessment !== "object") return pillars;
  const a = assessment as Record<string, unknown>;
  const outcome = a["outcome"];
  if (outcome !== "hung_up" && outcome !== "unresolved" && outcome !== "recovered") return pillars;
  const normalize = (text: string) => text.toLowerCase().replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
  const source = normalize(transcript);
  const verified = (quote: unknown): quote is string => typeof quote === "string" && !!quote.trim() && source.includes(normalize(quote));
  if (!verified(a["agent_quote"]) || !verified(a["client_quote"])) return pillars;
  const note = `${NOTES[outcome]} You said: “${a["agent_quote"]}”. The client said: “${a["client_quote"]}”.`;
  return { ...pillars, intro: { ...pillars.intro, score: Math.min(pillars.intro.score, CAPS[outcome]), to_fix: `${note}${pillars.intro.to_fix ? ` ${pillars.intro.to_fix}` : ""}` } };
}