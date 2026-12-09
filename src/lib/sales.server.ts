/** Server-only helpers for the Sales & Compliance Vault. */
import type { ChecklistItem, ItemResult } from "@/lib/sales-compliance";

const MAX_COPY_BYTES = 90 * 1024 * 1024;

/** Copy a Drive recording into private storage so it survives unsharing. Returns the path, or null if it can't be copied. */
export async function copyDriveRecording(sb: any, driveUrl: string, path: string): Promise<{ path: string; mime: string } | null> {
  const { resolveMedia } = await import("@/lib/academy/media");
  const { readMediaWithinLimit } = await import("@/lib/drive-stream.server");
  const media = resolveMedia(driveUrl);
  if (media.kind !== "drive" || !media.fetchUrl) return null;
  try {
    const res = await fetch(`${media.fetchUrl}&confirm=t`, { redirect: "follow" });
    const mime = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
    if (!res.ok || !(mime.startsWith("audio/") || mime.startsWith("video/"))) { await res.body?.cancel(); return null; }
    const buf = await readMediaWithinLimit(res, MAX_COPY_BYTES);
    if (!buf) return null;
    const { error } = await sb.storage.from("sales-recordings").upload(path, buf, { contentType: mime, upsert: true });
    if (error) { console.error("sales copy upload failed", error.message); return null; }
    return { path, mime };
  } catch (e) {
    console.error("sales drive copy failed", e);
    return null;
  }
}

export async function scoreCompliance(transcript: string, items: ChecklistItem[]): Promise<{ results: ItemResult[]; summary: string }> {
  if (!process.env["LOVABLE_API_KEY"]) throw new Error("AI isn't configured.");
  const list = items.map((i) => `- id=${i.id} | ${i.label}${i.required ? " (required)" : ""}: ${i.guidance}`).join("\n");
  const instructions = `You are a compliance auditor for a final expense / life insurance agency. Read the sales call transcript and decide, for EACH checklist item, whether the agent clearly did it on this recording. Be strict: only mark met when the transcript shows it. The agency does NOT require a recorded-line disclosure, a licensed-agent statement, a replacement question, or word-for-word health questions; never penalize their absence. The agency's goals are high placement and persistency, so pay close attention to whether a real bank account (routing + account number) was taken rather than a card, whether the full Social was collected, and whether the client clearly understands the coverage, carrier, amount, premium and draft date. Use three outcomes per item: "met" when fully done; "partial" when the agent clearly attempted it and got most of the way (e.g. read most of a section, collected bank numbers but did not confirm both back, mentioned a draft date without both initial and recurring dates); "missed" when it was not done or not attempted. Signatures/authorization codes not collected on the call are always "missed". For met and partial items give the [mm:ss] timestamp where it happens converted to milliseconds, and a short quote as evidence. For missed items set timestamp_ms to -1 and explain briefly what was missing. Then write a 2-3 sentence compliance summary.\nChecklist:\n${list}`;
  const schema = {
    type: "object", additionalProperties: false,
    properties: {
      items: { type: "array", items: { type: "object", additionalProperties: false, properties: { item_id: { type: "string" }, outcome: { type: "string", enum: ["met", "partial", "missed"] }, timestamp_ms: { type: "integer" }, evidence: { type: "string" } }, required: ["item_id", "outcome", "timestamp_ms", "evidence"] } },
      summary: { type: "string" },
    },
    required: ["items", "summary"],
  };
  const { generateResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
  let text = "";
  try {
    const res = await generateResponse({
      model: "openai/gpt-6-astra",
      instructions,
      input: `TRANSCRIPT:\n${transcript.slice(0, 90000)}`,
      text: { format: { type: "json_schema", name: "compliance_audit", schema, strict: true } },
    } as any);
    for (const o of (res as any).output ?? []) if (o.type === "message") for (const c of o.content ?? []) if (c.type === "output_text") text += c.text;
  } catch (e) {
    if (e instanceof GatewayError) {
      console.error("Compliance scoring failed", e.code, e.httpStatus);
      if (e.httpStatus === 429) throw new Error("AI is busy right now. Try again in a minute.");
      if (e.httpStatus === 402) throw new Error("AI credits are used up. Add credits in workspace settings.");
      throw new Error(`AI scoring failed (${e.httpStatus ?? e.code}).`);
    }
    throw e;
  }
  const parsed = JSON.parse(text || "{}");
  const ids = new Set(items.map((i) => i.id));
  const results: ItemResult[] = (Array.isArray(parsed.items) ? parsed.items : [])
    .filter((r: any) => ids.has(String(r.item_id)))
    .map((r: any) => ({ item_id: String(r.item_id), met: r.outcome === "met", partial: r.outcome === "partial", timestamp_ms: Number(r.timestamp_ms) >= 0 ? Number(r.timestamp_ms) : null, evidence: String(r.evidence ?? "").slice(0, 500) }));
  return { results, summary: String(parsed.summary ?? "").slice(0, 2000) };
}
