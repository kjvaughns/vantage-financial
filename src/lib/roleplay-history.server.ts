import { elevenRequest } from "./elevenlabs-roleplay.server";
import type { RoleplayTranscript } from "./roleplay";

export type RoleplayHistory = {
  status?: string;
  metadata?: { call_duration_secs?: number; termination_reason?: string };
  transcript?: { role: string; message?: string; time_in_call_secs?: number; tool_calls?: { tool_name?: string }[] }[];
};

export function prospectEndedCall(history: RoleplayHistory): boolean {
  return history.metadata?.termination_reason?.replace(/\.$/, "") === "end_call tool was called"
    || !!history.transcript?.some(row => row.tool_calls?.some(tool => tool.tool_name === "end_call"));
}

export function historyTranscript(history: RoleplayHistory): RoleplayTranscript[] {
  return (history.transcript ?? []).flatMap(row => row.message?.trim() ? [{ speaker: row.role === "user" ? "Agent" as const : "Prospect" as const, text: row.message, start: (row.time_in_call_secs ?? 0) * 1000, end: (row.time_in_call_secs ?? 0) * 1000 }] : []);
}

export async function readRoleplayHistory(sessionId: string): Promise<RoleplayHistory> {
  return await (await elevenRequest(`/convai/conversations/${encodeURIComponent(sessionId)}`, { signal: AbortSignal.timeout(3000) })).json() as RoleplayHistory;
}

// Stay below the post-disconnect Worker grace period; saving also rechecks later.
export async function waitForRoleplayHistory(sessionId: string, alreadyIntentional: boolean): Promise<RoleplayHistory> {
  const deadline = Date.now() + 20000;
  let history: RoleplayHistory = {};
  do {
    try { history = await readRoleplayHistory(sessionId); } catch { /* Retry transient processing responses without losing live captions. */ }
    if (alreadyIntentional || prospectEndedCall(history) || history.status === "done" || Date.now() >= deadline) break;
    await new Promise(resolve => setTimeout(resolve, Math.min(1000, deadline - Date.now())));
  } while (Date.now() <= deadline);
  return history;
}