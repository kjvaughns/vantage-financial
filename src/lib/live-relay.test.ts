import { afterEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ endedByProspect: false, earlyMetadata: false, sockets: [] as Array<{ sent: string[]; callbacks: Record<string, (data?: string) => void> }>, claim: vi.fn(), store: vi.fn() }));
vi.mock("./roleplay-access.server", () => ({ claimRoleplayTicket: mocks.claim, storeRoleplaySession: mocks.store }));
vi.mock("./elevenlabs-roleplay.server", () => ({
  ensureProspectAgent: async () => "agent", elevenRequest: async (path: string) => new Response(JSON.stringify(path.includes("/conversations/") && mocks.endedByProspect ? { metadata: { call_duration_secs: 8 }, transcript: [{ role: "agent", message: "I said no. I'm done.", time_in_call_secs: 7, tool_calls: [{ tool_name: "end_call" }] }] } : { signed_url: "wss://example.test" })),
  prospectInitiation: () => ({ type: "conversation_initiation_client_data" }), END_ROLEPLAY_MESSAGE: "__vantage_roleplay_end__",
}));
vi.mock("ws", () => ({ WebSocket: class {
  readyState = 1; sent: string[] = []; callbacks: Record<string, (data?: string) => void> = {};
  constructor() { mocks.sockets.push(this); }
  once(event: string, callback: () => void) { if (event === "open") queueMicrotask(() => {
    callback();
    if (mocks.earlyMetadata) this.callbacks["message"]?.(JSON.stringify({ type: "conversation_initiation_metadata", conversation_initiation_metadata_event: { conversation_id: "early-session" } }));
  }); }
  on(event: string, callback: (data?: string) => void) { this.callbacks[event] = callback; }
  send(data: string) { this.sent.push(data); }
  close() { this.readyState = 3; }
} }));
import { bindLiveConnection, type LiveSocket } from "./live-relay.server";

async function connect(earlyMetadata = false) {
  mocks.endedByProspect = false;
  mocks.earlyMetadata = earlyMetadata;
  vi.useFakeTimers(); mocks.sockets.length = 0;
  mocks.claim.mockResolvedValue({ id: "attempt", scenario: {}, learningGuidance: "" }); mocks.store.mockResolvedValue(undefined);
  let receive: (data: unknown) => void = () => {};
  const send = vi.fn(); const close = vi.fn();
  const socket: LiveSocket = { readyState: 1, send, close, onMessage: callback => { receive = callback; }, onClose: () => {}, onError: () => {} };
  bindLiveConnection(socket, { provider: "elevenlabs" }, { waitUntil: task => { void task.catch(() => {}); } });
  receive(JSON.stringify({ type: "conversation_initiation_client_data" }));
  await vi.advanceTimersByTimeAsync(0);
  const provider = mocks.sockets[0];
  if (!provider) throw new Error("Provider was not connected");
  const event = (value: object) => provider.callbacks["message"]?.(JSON.stringify(value));
  return { send, close, provider, event, receive };
}
afterEach(() => { vi.clearAllTimers(); vi.useRealTimers(); });
describe("Voice startup lifecycle", () => {
  it("saves an actual prospect hangup as intentionally ended with its transcript and duration", async () => {
    const c = await connect();
    c.event({ type: "conversation_initiation_metadata", conversation_initiation_metadata_event: { conversation_id: "session" } });
    mocks.endedByProspect = true;
    c.provider.callbacks["close"]?.();
    await vi.advanceTimersByTimeAsync(400);
    expect(mocks.store).toHaveBeenLastCalledWith("attempt", expect.objectContaining({ ended: true, intentional: true, seconds: 8, transcript: [expect.objectContaining({ speaker: "Prospect", text: "I said no. I'm done." })] }));
    expect(c.close).toHaveBeenCalledWith(1000, "Practice saved");
  });
  it("does not lose metadata arriving in the same turn as the provider opens", async () => {
    const c = await connect(true);
    expect(c.send).toHaveBeenCalledWith(JSON.stringify({ type: "conversation_initiation_metadata", conversation_initiation_metadata_event: { conversation_id: "early-session" } }));
    for (let i = 0; i < 10; i++) {
      c.receive(JSON.stringify({ type: "user_activity" }));
      await vi.advanceTimersByTimeAsync(5000);
    }
    expect(c.close).not.toHaveBeenCalled();
  });
  it("answers early pings without letting them precede metadata in the browser", async () => {
    const c = await connect();
    c.event({ type: "ping", ping_event: { event_id: 42 } });
    c.event({ type: "vad_score", vad_score_event: { vad_score: 0 } });
    expect(c.provider.sent).toContain(JSON.stringify({ type: "pong", event_id: 42 }));
    expect(c.send).not.toHaveBeenCalled();
    c.event({ type: "conversation_initiation_metadata", conversation_initiation_metadata_event: { conversation_id: "session" } });
    expect(JSON.parse(c.send.mock.calls[0]?.[0] as string).type).toBe("conversation_initiation_metadata");
    expect(JSON.parse(c.send.mock.calls[1]?.[0] as string).type).toBe("vad_score");
  });
  it("allows startup longer than 20 seconds and starts heartbeat timing only after metadata", async () => {
    const c = await connect();
    await vi.advanceTimersByTimeAsync(25000);
    expect(c.close).not.toHaveBeenCalled();
    c.event({ type: "conversation_initiation_metadata" });
    await vi.advanceTimersByTimeAsync(15000);
    expect(c.close).not.toHaveBeenCalled();
    c.receive(JSON.stringify({ type: "user_activity" }));
    await vi.advanceTimersByTimeAsync(15000);
    expect(c.close).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(11000);
    expect(c.close).toHaveBeenCalledWith(1011, "Voice connection was lost.");
  });
});