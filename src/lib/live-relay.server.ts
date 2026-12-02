import { claimRoleplayTicket, storeRoleplaySession } from "./roleplay-access.server";
import { ensureProspectAgent, elevenRequest, prospectInitiation, END_ROLEPLAY_MESSAGE } from "./elevenlabs-roleplay.server";
import { appendRoleplayTranscript, type RoleplayTranscript } from "./roleplay";
import { createRoleplayEndDetector } from "./prospect-rules.server";

export type LiveConfig = { provider: "elevenlabs" };
export type LiveSocket = {
  readonly readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  onMessage(handler: (data: unknown) => void): void;
  onClose(handler: () => void): void;
  onError(handler: () => void): void;
};
export type LiveExecutionContext = { waitUntil(task: Promise<unknown>): void };
type WorkerSocket = WebSocket & { accept(): void };
declare const WebSocketPair: { new (): { 0: WorkerSocket; 1: WorkerSocket } };
export function getLiveConfig(): LiveConfig { return { provider: "elevenlabs" }; }
export function validateLiveUpgrade(request: Request, options: { allowMissingOrigin?: boolean } = {}): Response | null {
  const origin = request.headers.get("origin");
  if (origin === null ? !options.allowMissingOrigin : origin !== new URL(request.url).origin) return new Response("Voice connection origin rejected", { status: 403 });
  if (request.method !== "GET" || request.headers.get("upgrade")?.toLowerCase() !== "websocket") return new Response("WebSocket required", { status: 426 });
  return null;
}
function workerSocket(socket: WorkerSocket): LiveSocket {
  return {
    get readyState() { return socket.readyState; },
    send: data => socket.send(data), close: (code, reason) => socket.close(code, reason),
    onMessage: handler => socket.addEventListener("message", event => handler(event.data)),
    onClose: handler => socket.addEventListener("close", handler), onError: handler => socket.addEventListener("error", handler),
  };
}

/** Subscribe before awaiting an upgrade/open: ready frames can arrive in that same turn. */
export function bufferLiveSocket(socket: LiveSocket): LiveSocket {
  const pending: unknown[] = [];
  let message: ((data: unknown) => void) | undefined;
  let closed = false;
  let failed = false;
  let onClose: (() => void) | undefined;
  let onError: (() => void) | undefined;
  socket.onMessage(data => {
    if (message) message(data);
    else if (pending.length < 64) pending.push(data);
    else { failed = true; socket.close(1011, "Voice startup buffer exceeded"); }
  });
  socket.onClose(() => { closed = true; onClose?.(); });
  socket.onError(() => { failed = true; onError?.(); });
  return {
    get readyState() { return socket.readyState; },
    send: data => socket.send(data), close: (code, reason) => socket.close(code, reason),
    onMessage: handler => { message = handler; for (const data of pending.splice(0)) handler(data); },
    onClose: handler => { onClose = handler; if (closed) queueMicrotask(handler); },
    onError: handler => { onError = handler; if (failed) queueMicrotask(handler); },
  };
}
export function handleLiveRequest(request: Request): Response {
  const waitUntil = (request as Request & Partial<LiveExecutionContext>).waitUntil;
  if (!waitUntil) return new Response("Live runtime unavailable", { status: 503 });
  const rejected = validateLiveUpgrade(request);
  if (rejected) return rejected;
  const pair = new WebSocketPair();
  const browser = bufferLiveSocket(workerSocket(pair[1]));
  pair[1].accept();
  bindLiveConnection(browser, getLiveConfig(), { waitUntil });
  const response: ResponseInit & { webSocket: WebSocket } = { status: 101, webSocket: pair[0] };
  if (request.headers.get("sec-websocket-protocol")?.split(",").map(s => s.trim()).includes("convai")) response.headers = { "Sec-WebSocket-Protocol": "convai" };
  return new Response(null, response);
}

async function connectProvider(url: string): Promise<LiveSocket> {
  if (typeof WebSocketPair !== "undefined") {
    const response = await fetch(url.replace(/^wss:/, "https:"), { headers: { Upgrade: "websocket" } });
    const socket = (response as Response & { webSocket?: WorkerSocket }).webSocket;
    if (!socket || response.status !== 101) throw new Error("ElevenLabs voice connection was rejected.");
    const buffered = bufferLiveSocket(workerSocket(socket));
    socket.accept();
    return buffered;
  }
  // Development only; published Workers use the native upgrade above.
  const { WebSocket: NodeSocket } = await import("ws");
  const socket = new NodeSocket(url);
  const buffered = bufferLiveSocket({
    get readyState() { return socket.readyState; }, send: data => socket.send(data), close: (code, reason) => socket.close(code, reason),
    onMessage: handler => socket.on("message", data => handler(data.toString())), onClose: handler => socket.on("close", handler), onError: handler => socket.on("error", handler),
  });
  await new Promise<void>((resolve, reject) => { socket.once("open", resolve); socket.once("error", () => reject(new Error("ElevenLabs voice connection failed."))); socket.once("close", () => reject(new Error("ElevenLabs closed before voice startup."))); });
  return buffered;
}

export function bindLiveConnection(browser: LiveSocket, _config: LiveConfig, execution: LiveExecutionContext): void {
  let provider: LiveSocket | undefined;
  let attemptId: string | undefined;
  let sessionId: string | undefined;
  let providerReady = false;
  let starting = false;
  let closing = false;
  let intentional = false;
  let failure: string | undefined;
  let started = Date.now();
  let lastHeartbeat = Date.now();
  let transcript: RoleplayTranscript[] = [];
  const isRoleplayEnd = createRoleplayEndDetector();
  let saveQueue = Promise.resolve();
  const runId = crypto.randomUUID();
  let startupTimer: ReturnType<typeof setTimeout> | undefined;
  let startupPhase = "waiting for browser";
  // The SDK cannot send its heartbeat until conversation metadata completes startup.
  const heartbeat = setInterval(() => { if (providerReady && Date.now() - lastHeartbeat > 20000) execution.waitUntil(finish("Voice connection was lost.")); }, 5000);
  function emit(event: object) { if (browser.readyState === 1) browser.send(JSON.stringify(event)); }
  function persist(ended = false, seconds = (Date.now() - started) / 1000) {
    if (!attemptId) return saveQueue;
    const id = attemptId;
    const rows = [...transcript];
    saveQueue = saveQueue.catch(() => {}).then(() => storeRoleplaySession(id, { transcript: rows, runId, ...(sessionId ? { sessionId } : {}), seconds, ended, intentional, ...(failure ? { error: failure } : {}) }));
    execution.waitUntil(saveQueue);
    return saveQueue;
  }
  async function finish(error?: string) {
    if (closing) return;
    closing = true;
    failure = error;
    clearTimeout(startupTimer); clearInterval(heartbeat);
    if (provider?.readyState === 1) provider.close(1000, "Call ended");
    // Preserve captions already in flight, then read authoritative provider history when available.
    await new Promise(resolve => setTimeout(resolve, 300));
    let seconds = Math.max(0, (Date.now() - started) / 1000);
    if (sessionId) {
      try {
        type History = { metadata?: { call_duration_secs?: number; termination_reason?: string }; transcript?: { role: string; message?: string; time_in_call_secs?: number; tool_calls?: { tool_name?: string }[] }[] };
        let details: History = {};
        // Native end_call can close the socket before provider history exposes its
        // tool result. Wait briefly before classifying a normal close as interrupted.
        for (let retry = 0; retry < 4; retry++) {
          details = await (await elevenRequest(`/convai/conversations/${encodeURIComponent(sessionId)}`)).json() as History;
          if (details.metadata?.termination_reason === "end_call tool was called." || details.transcript?.some(row => row.tool_calls?.some(tool => tool.tool_name === "end_call"))) intentional = true;
          if (intentional || failure || retry === 3) break;
          await new Promise(resolve => setTimeout(resolve, 1000));
        }
        if (typeof details.metadata?.call_duration_secs === "number" && details.metadata.call_duration_secs > 0) seconds = details.metadata.call_duration_secs;
        if (details.transcript?.some(row => row.tool_calls?.some(tool => tool.tool_name === "end_call"))) intentional = true;
        if (details.transcript?.length) transcript = details.transcript.flatMap(row => row.message ? [{ speaker: row.role === "user" ? "Agent" as const : "Prospect" as const, text: row.message, start: (row.time_in_call_secs ?? 0) * 1000, end: (row.time_in_call_secs ?? 0) * 1000 }] : []);
      } catch { /* Live captions still persist when provider history is processing. */ }
    }
    try { await persist(true, seconds); }
    catch { failure = "Couldn't save the practice transcript."; }
    if (browser.readyState === 1) browser.close(failure ? 1011 : 1000, failure ?? "Practice saved");
  }
  startupTimer = setTimeout(() => { console.error("Voice startup timed out", { phase: startupPhase, elapsedMs: Date.now() - started }); execution.waitUntil(finish("Voice startup timed out.")); }, 45000);
  async function start(event: { dynamic_variables?: { vantage_ticket?: unknown } }) {
    startupPhase = "validating practice ticket";
    const attempt = await claimRoleplayTicket(event.dynamic_variables?.vantage_ticket);
    attemptId = attempt.id;
    if (closing) { await persist(true); return; }
    startupPhase = "preparing prospect";
    const agentId = await ensureProspectAgent();
    if (closing) return;
    startupPhase = "requesting voice connection";
    const result = await (await elevenRequest(`/convai/conversation/get-signed-url?agent_id=${encodeURIComponent(agentId)}`)).json() as { signed_url?: string };
    if (!result.signed_url) throw new Error("ElevenLabs didn't return a voice connection.");
    if (closing) return;
    startupPhase = "opening voice connection";
    const connected = await connectProvider(result.signed_url);
    if (closing) { connected.close(); return; }
    provider = connected;
    startupPhase = "waiting for voice metadata";
    const startupEvents: object[] = [];
    provider.onMessage(data => {
      try {
        if (typeof data !== "string") return;
        const incoming = JSON.parse(data);
        const type = incoming.type;
        // Provider pings may precede metadata. The browser SDK requires metadata
        // as its very first message; answer transport pings here on both paths.
        if (type === "ping") {
          const eventId = incoming.ping_event?.event_id;
          if (typeof eventId === "number") connected.send(JSON.stringify({ type: "pong", event_id: eventId }));
          return;
        }
        if (closing && ["audio", "agent_response"].includes(type)) return;
        if (type === "conversation_initiation_metadata") {
          sessionId = incoming.conversation_initiation_metadata_event?.conversation_id;
          providerReady = true;
          started = Date.now(); lastHeartbeat = started; clearTimeout(startupTimer); void persist();
          emit(incoming);
          for (const queued of startupEvents) emit(queued);
          startupEvents.length = 0;
          return;
        }
        if (type === "user_transcript" || type === "agent_response") {
          const text = type === "user_transcript" ? incoming.user_transcription_event?.user_transcript : incoming.agent_response_event?.agent_response;
          if (typeof text === "string" && text.trim()) {
            const time = Date.now() - started;
            transcript = appendRoleplayTranscript(transcript, { speaker: type === "user_transcript" ? "Agent" : "Prospect", text: `${text} `, start: time, end: time });
            void persist();
            if (type === "user_transcript" && isRoleplayEnd(text)) {
              emit(incoming);
              intentional = true;
              execution.waitUntil(finish());
              return;
            }
          }
        }
        // Explicit allowlist: private prompts, provider debugging and tools never reach trainees.
        if (["audio", "interruption", "user_transcript", "agent_response", "agent_response_correction", "vad_score"].includes(type)) {
          if (providerReady) emit(incoming);
          else {
            if (startupEvents.length >= 64) throw new Error("Voice metadata missing.");
            startupEvents.push(incoming);
          }
        }
      } catch { execution.waitUntil(finish("Invalid voice service response.")); }
    });
    provider.onClose(() => execution.waitUntil(finish()));
    provider.onError(() => execution.waitUntil(finish("ElevenLabs voice connection failed.")));
    provider.send(JSON.stringify(prospectInitiation(attempt.scenario, attempt.learningGuidance)));
  }
  browser.onMessage(raw => {
    try {
      if (typeof raw !== "string" || raw.length > 128 * 1024) throw new Error("Invalid voice message.");
      const event = JSON.parse(raw);
      lastHeartbeat = Date.now();
      if (closing) return;
      if (!starting) {
        if (event.type !== "conversation_initiation_client_data") throw new Error("Secure voice startup required.");
        starting = true;
        execution.waitUntil(start(event).catch(error => { console.error("ElevenLabs voice startup failed", error instanceof Error ? error.message : "Unknown failure"); return finish(error instanceof Error ? error.message : "Voice practice couldn't start."); }));
        return;
      }
      if (event.type === "contextual_update" && event.text === END_ROLEPLAY_MESSAGE) { intentional = true; execution.waitUntil(finish()); return; }
      if (!provider || provider.readyState !== 1) return;
      // No client-provided prompt, voice, persona, tools, or difficulty overrides are forwarded.
      if (typeof event.user_audio_chunk === "string" && Object.keys(event).length === 1) provider.send(JSON.stringify({ user_audio_chunk: event.user_audio_chunk }));
      else if (event.type === "pong" && typeof event.event_id === "number") provider.send(JSON.stringify({ type: "pong", event_id: event.event_id }));
      else if (event.type === "user_activity") { /* same-origin connection heartbeat */ }
      else throw new Error("Unsupported voice command.");
    } catch { execution.waitUntil(finish("Voice connection could not continue.")); }
  });
  browser.onClose(() => execution.waitUntil(finish()));
  browser.onError(() => execution.waitUntil(finish("Voice control connection failed.")));
}
