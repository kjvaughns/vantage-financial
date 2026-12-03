import { afterEach, describe, expect, it, vi } from "vitest";
const request = vi.hoisted(() => vi.fn());
vi.mock("./elevenlabs-roleplay.server", () => ({ elevenRequest: request }));
import { waitForRoleplayHistory, prospectEndedCall, historyTranscript } from "./roleplay-history.server";
afterEach(() => { vi.useRealTimers(); vi.clearAllMocks(); });
describe("Delayed provider completion", () => {
  it("waits for a 15-second post-call delay and recognizes a completed 20-minute call", async () => {
    vi.useFakeTimers();
    const start = Date.now();
    request.mockImplementation(async () => new Response(JSON.stringify(Date.now() - start < 15000 ? { status: "processing" } : { status: "done", metadata: { call_duration_secs: 1236, termination_reason: "end_call tool was called." }, transcript: [{ role: "user", message: "Any questions?", time_in_call_secs: 1230 }, { role: "agent", message: "No, thank you.", time_in_call_secs: 1235 }] })));
    const pending = waitForRoleplayHistory("session", false);
    await vi.advanceTimersByTimeAsync(15000);
    const history = await pending;
    expect(prospectEndedCall(history)).toBe(true);
    expect(history.metadata?.call_duration_secs).toBe(1236);
    expect(historyTranscript(history)).toHaveLength(2);
  });
  it("does not turn a completed network disconnect into an intentional end", async () => {
    request.mockResolvedValue(new Response(JSON.stringify({ status: "done", metadata: { termination_reason: "connection lost" } })));
    expect(prospectEndedCall(await waitForRoleplayHistory("session", false))).toBe(false);
  });
  it("bounds processing retries to 20 seconds without inventing completion", async () => {
    vi.useFakeTimers();
    request.mockImplementation(async () => new Response(JSON.stringify({ status: "processing" })));
    const pending = waitForRoleplayHistory("session", false);
    await vi.advanceTimersByTimeAsync(20000);
    expect(prospectEndedCall(await pending)).toBe(false);
    expect(request).toHaveBeenCalledTimes(21);
  });
  it("recognizes native end_call tool evidence without a termination reason", () => {
    expect(prospectEndedCall({ transcript: [{ role: "agent", tool_calls: [{ tool_name: "end_call" }] }] })).toBe(true);
  });
});