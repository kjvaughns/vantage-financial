import { useCallback, useEffect, useRef, useState } from "react";
import type { Conversation } from "@elevenlabs/client";
import { createConnectionChime } from "@/lib/connection-chime";

export type LiveEvent = { type: string; error?: { message?: string }; usage?: { seconds?: number }; finalized?: boolean; [key: string]: unknown };
type VoiceState = { status: "idle" | "connecting" | "connected" | "stopping" | "closed"; error: string | null; hasConnected: boolean; finalized: boolean | null; muted: boolean; playbackBlocked: boolean };
const initial: VoiceState = { status: "idle", error: null, hasConnected: false, finalized: null, muted: false, playbackBlocked: false };

// Pinned ElevenLabs browser SDK exposes processed input/output controllers at runtime.
// Mix in the SDK's existing output context: a third AudioContext can be interrupted by mobile browsers mid-call.
export function captureStreams(conversation: Conversation): { stream: MediaStream; release: () => void } {
  const controllers = conversation as unknown as { input?: { getAnalyser(): AnalyserNode | undefined }; output?: { getAnalyser(): AnalyserNode | undefined } };
  const input = controllers.input?.getAnalyser();
  const output = controllers.output?.getAnalyser();
  if (!input || !output) throw new Error("This browser couldn't capture both voices. Try Chrome or Safari.");
  const inputContext = input.context as AudioContext;
  const outputContext = output.context as AudioContext;
  const micDestination = inputContext.createMediaStreamDestination();
  const mixedDestination = outputContext.createMediaStreamDestination();
  const microphoneSource = outputContext.createMediaStreamSource(micDestination.stream);
  input.connect(micDestination);
  microphoneSource.connect(mixedDestination);
  output.connect(mixedDestination);
  return { stream: mixedDestination.stream, release: () => {
    try { input.disconnect(micDestination); microphoneSource.disconnect(); output.disconnect(mixedDestination); } catch { /* SDK may already have closed its contexts. */ }
    micDestination.stream.getTracks().forEach(t => t.stop());
    mixedDestination.stream.getTracks().forEach(t => t.stop());
  } };
}

export function useLiveVoice(options: { url?: string; ticket?: string; onEvent?: (event: LiveEvent) => void | Promise<void>; onStream?: (recording: MediaStream) => void } = {}) {
  const latest = useRef(options); latest.current = options;
  const mounted = useRef(true);
  const session = useRef<Conversation | null>(null);
  const cleanup = useRef<(() => void) | null>(null);
  const heartbeat = useRef<ReturnType<typeof setInterval> | null>(null);
  const deadline = useRef<ReturnType<typeof setTimeout> | null>(null);
  const started = useRef(0);
  const stopping = useRef(false);
  const busy = useRef(false);
  const chime = useRef<ReturnType<typeof createConnectionChime> | null>(null);
  const prepareAudio = useCallback(() => {
    try { chime.current ??= createConnectionChime(new AudioContext()); chime.current.prepare(); }
    catch { /* Connection sound is optional when Web Audio is unavailable. */ }
  }, []);
  const cancelAudio = useCallback(() => { chime.current?.close(); chime.current = null; }, []);
  const audioRef = useRef<HTMLAudioElement>(null);
  const [call, setCall] = useState(initial);
  const emit = useCallback((event: LiveEvent) => { void Promise.resolve(latest.current.onEvent?.(event)).catch(() => console.error("Practice event handler failed")); }, []);
  const release = useCallback((saved: boolean) => {
    if (heartbeat.current) clearInterval(heartbeat.current);
    if (deadline.current) clearTimeout(deadline.current);
    emit({ type: "app.closed", finalized: saved });
    cleanup.current?.(); cleanup.current = null; session.current = null; busy.current = false;
    cancelAudio();
    if (mounted.current) setCall(previous => ({ ...previous, status: "closed", muted: false, finalized: saved }));
  }, [emit, cancelAudio]);
  const stop = useCallback(() => {
    if (!busy.current || stopping.current) return;
    stopping.current = true;
    if (mounted.current) setCall(previous => ({ ...previous, status: "stopping" }));
    emit({ type: "app.stopping" });
    const current = session.current;
    if (!current) return;
    // Relay consumes this control message; it never reaches the prospect's prompt.
    current.sendContextualUpdate("__vantage_roleplay_end__");
    deadline.current = setTimeout(() => { void current.endSession(); release(false); }, 15000);
  }, [emit, release]);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; if (heartbeat.current) clearInterval(heartbeat.current); if (deadline.current) clearTimeout(deadline.current); void session.current?.endSession(); cleanup.current?.(); cancelAudio(); }; }, [cancelAudio]);
  const start = useCallback((ticket?: string) => {
    if (busy.current || !mounted.current) return;
    busy.current = true; stopping.current = false; setCall({ ...initial, status: "connecting" });
    prepareAudio();
    void (async () => {
      try {
        const { Conversation: ElevenConversation } = await import("@elevenlabs/client");
        if (!mounted.current || stopping.current) { release(false); return; }
        const url = new URL(latest.current.url ?? "/api/live", window.location.href);
        url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
        const connected = await ElevenConversation.startSession({
          signedUrl: url.href, connectionType: "websocket", dynamicVariables: { vantage_ticket: ticket ?? latest.current.ticket ?? "" },
          onConversationCreated: current => {
            session.current = current;
            const captured = captureStreams(current); cleanup.current = captured.release;
            latest.current.onStream?.(captured.stream);
          },
          onConnect: () => {
            if (!mounted.current || stopping.current) return;
            started.current = Date.now();
            chime.current?.connected();
            if (mounted.current) setCall(previous => ({ ...previous, status: "connected", hasConnected: true }));
            emit({ type: "app.connected" });
          },
          onMessage: message => { const time = Date.now() - started.current; emit({ type: message.source === "user" ? "session.input_transcript.delta" : "session.output_transcript.delta", delta: `${message.message} `, start_ms: time, end_ms: time }); },
          onError: message => { if (mounted.current) setCall(previous => ({ ...previous, error: message })); },
          onDisconnect: details => {
            const saved = details.reason === "agent" && details.closeCode === 1000;
            emit({ type: "session.closed", usage: { seconds: Math.max(0, (Date.now() - started.current) / 1000) } });
            if (!saved && mounted.current) setCall(previous => ({ ...previous, error: ("message" in details ? details.message : "closeReason" in details ? details.closeReason : undefined) ?? "Voice call ended before saving was confirmed." }));
            release(saved);
          },
        });
        if (!mounted.current || stopping.current) { session.current = connected; stopping.current = false; stop(); return; }
        session.current = connected;
        heartbeat.current = setInterval(() => connected.sendUserActivity(), 5000);
      } catch (error) {
        emit({ type: "app.error", error: { message: error instanceof Error ? error.message : "ElevenLabs couldn't start practice." } });
        if (mounted.current) setCall(previous => ({ ...previous, error: error instanceof Error ? error.message : "Couldn't start practice." }));
        void session.current?.endSession(); release(false);
      }
    })();
  }, [emit, release, stop, prepareAudio]);
  const setMuted = useCallback((muted: boolean) => { session.current?.setMicMuted(muted); if (session.current) setCall(previous => ({ ...previous, muted })); }, []);
  const resumePlayback = useCallback(() => {}, []);
  return { ...call, audioRef, start, stop, setMuted, resumePlayback, prepareAudio, cancelAudio };
}
