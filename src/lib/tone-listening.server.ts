/** Server-only: sends the opening of a call recording to an audio model that judges the agent's
 *  voice in the Intro and Needs Analysis against the stored tone benchmark. */
import { PLAIN_FEEDBACK_STYLE } from "./feedback-style";
import { TONE_MISSES, TONE_TAGS, listenBytes, listenFormat, type ListenedTone, normalizeTone } from "./tone-listening";

export type ListenAudio = { data: string; format: string };

function toBase64(bytes: Uint8Array): string {
  let out = "";
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) out += String.fromCharCode(...bytes.subarray(i, i + step));
  return btoa(out);
}

/** Download only the part of the recording that covers the listening window. Null when it cannot be used. */
export async function fetchListenAudio(url: string, windowMs: number, durationMs: number, maxBytes?: number): Promise<ListenAudio | null> {
  const probe = await fetch(url, { headers: { Range: "bytes=0-0" } });
  await probe.body?.cancel();
  const mime = (probe.headers.get("content-type") ?? "").split(";")[0]?.trim().toLowerCase() ?? "";
  const total = Number(probe.headers.get("content-range")?.split("/")[1] ?? probe.headers.get("content-length") ?? 0);
  const format = listenFormat(mime);
  if (!probe.ok || !format || !Number.isFinite(total) || total <= 0) return null;
  const want = listenBytes({ mime, totalBytes: total, windowMs, durationMs, ...(maxBytes ? { maxBytes } : {}) });
  if (!want) return null;
  const res = await fetch(url, { headers: { Range: `bytes=0-${want - 1}` } });
  if (!res.ok) { await res.body?.cancel(); return null; }
  const bytes = new Uint8Array(await res.arrayBuffer());
  if (bytes.byteLength < 1024) return null;
  return { data: toBase64(bytes.byteLength > want ? bytes.subarray(0, want) : bytes), format };
}

const clock = (ms: number) => `${String(Math.floor(ms / 60000)).padStart(2, "0")}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

/** Listen to the agent's voice. Returns null when the recording could not be judged; never throws for the caller to fail a review. */
export async function listenToTone(input: { audio: ListenAudio; transcript: string; benchmark: string; windowMs: number; advanced?: boolean }): Promise<ListenedTone | null> {
  const system = `You are the Vantage Financial voice coach. You LISTEN to a sales call recording and judge how the AGENT'S VOICE sounds. The words are graded elsewhere; you only judge sound: speed, pitch, volume, pauses, emphasis, whether sentences end going down or up, smiling or laughing, warmth, steadiness.
Only judge the Intro and the Needs Analysis. Stop at ${clock(input.windowMs)}; ignore anything after it. The recording may simply cut off there.
The agent is the person selling veteran burial / final expense coverage. The other voice is the client (often a practice client). Never judge the client's voice.
TONE BENCHMARK (how the manager, KJ, sounds on his own model calls; this is the only standard):
${input.benchmark}
Tone tags: ${TONE_TAGS.join(", ")}. When the agent's voice misses the tag a moment called for, describe what you heard with one of: ${TONE_MISSES.join(", ")}.
WHAT MATTERS MOST: the agent must sound like an authority figure from the first sentence, then switch tone when the moment calls for it (concerned, confused, playful) and stay assertive when the client pushes back.
SCORING each section 1 to 10: 9-10 sounds like the benchmark, including the right tone switches. 7-8 mostly right, one or two moments off. 5-6 steady but flat, or the right idea with shaky delivery. 3-4 unsure, rushed, asking permission or defensive for much of it. 1-2 no control of the voice at all.${input.advanced ? " This is the hardest practice level: be strict about the opener. An opener that sounds unsure or goes up at the end like a question cannot score above 5 for the Intro." : ""}
Be fair: never lower a score for an accent, a bad microphone, background noise, one "um", or because the client was rude. A tone switch only counts as missing when the client actually gave the agent that moment. If you cannot clearly hear the agent in a section, or the section never happened before ${clock(input.windowMs)}, set heard to false for it.
Return JSON only:
{"intro": {"heard": boolean, "score": integer, "went_well": string, "to_fix": string}, "needs_analysis": {"heard": boolean, "score": integer, "went_well": string, "to_fix": string}, "moments": [{"time_ms": integer, "section": "intro" | "needs_analysis", "expected": tone tag, "heard": tone tag or miss word, "line": the agent's exact words from the transcript (short), "note": one or two short sentences on how the voice sounded and how to say it next time}]}
went_well and to_fix: 1 to 2 short sentences each about the voice only. Put the tone tag in parentheses when you name one, like (authoritative). Leave to_fix empty when nothing needs fixing and went_well empty when nothing stood out; never invent either.
Every to_fix must explain HOW to improve, not just say "be confident" or "use more emotion": name the heard problem, then a specific change to speed, pauses, emphasis, volume or sentence endings that fits that moment. For example, if the opener went up like a question, tell the agent to finish it with a steady downward ending and pause before the next question. For a worried client, explain where to slow down and soften the voice; only suggest playful or confused tone when that exchange calls for it. Do not tell agents to change an accent or force every tone into every call.
For a missed-tone moment, note must give one concrete way to deliver that exact line next time. For a matched moment, explain what worked and encourage keeping it. Quote only the agent's exact recorded words; never claim the client's reaction was caused by tone unless the recording supports that. These notes also appear in the main after-call explanation, including on successful closes.
moments: 3 to 6 of the moments that mattered most, in order, good and bad. Take time_ms from the transcript timestamps.
${PLAIN_FEEDBACK_STYLE}`;
  const { streamChatCompletion, GatewayError } = await import("@lovable.dev/ai-gateway");
  let text = "";
  try {
    const stream = await streamChatCompletion({
      model: "google/gemini-3.8-flash",
      messages: [
        { role: "system", content: system },
        { role: "user", content: [
          { type: "text", text: `TRANSCRIPT (for words, timing and who is speaking; tone must come from listening):\n${input.transcript.slice(0, 40000)}` },
          { type: "input_audio", input_audio: { data: input.audio.data, format: input.audio.format } },
        ] },
      ],
      response_format: { type: "json_object" },
    });
    for await (const event of stream) text += event.choices?.[0]?.delta?.content ?? "";
  } catch (e) {
    if (e instanceof GatewayError) console.error("Tone listening failed", e.code, e.httpStatus, e.ids);
    else console.error("Tone listening failed", e);
    return null;
  }
  try {
    return normalizeTone(JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, "")), input.transcript);
  } catch {
    console.error("Tone listening returned unreadable output");
    return null;
  }
}
