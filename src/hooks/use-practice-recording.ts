import { useEffect, useRef, useState } from "react";

/** Mix agent microphone and remote prospect tracks without capturing the user's speakers twice. */
export function usePracticeRecording(onRecording: (blob: Blob, owner: string | null) => void) {
  const latest = useRef(onRecording);
  latest.current = onRecording;
  const recorder = useRef<MediaRecorder | null>(null);
  const context = useRef<AudioContext | null>(null);
  const chunks = useRef<Blob[]>([]);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stop = () => {
    const active = recorder.current;
    if (active && active.state !== "inactive") active.stop();
  };
  useEffect(() => () => { stop(); if (!recorder.current) { void context.current?.close(); context.current = null; } }, []);
  const prepare = () => {
    if (!window.MediaRecorder || !window.AudioContext) throw new Error("This browser doesn't support recorded voice practice. Try Chrome or Safari.");
    const audio = new AudioContext();
    context.current = audio;
    void audio.resume();
    setError(null);
  };
  /** owner binds the finished recording to the attempt that produced it, even if it arrives after a restart. */
  const capture = (microphone: MediaStream, playback: MediaStream, owner: string | null = null) => {
    try {
      const audio = context.current;
      if (!audio) throw new Error("Recording was not prepared.");
      const destination = audio.createMediaStreamDestination();
      audio.createMediaStreamSource(microphone).connect(destination);
      audio.createMediaStreamSource(playback).connect(destination);
      const mime = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find(type => MediaRecorder.isTypeSupported(type));
      if (!mime) throw new Error("This browser can't record this call. Try Chrome or Safari.");
      const active = new MediaRecorder(destination.stream, { mimeType: mime });
      const parts: Blob[] = [];
      chunks.current = parts;
      recorder.current = active;
      active.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
      active.onerror = () => setError("The browser couldn't record this call.");
      active.onstop = () => {
        setRecording(false);
        const blob = new Blob(parts, { type: active.mimeType });
        if (recorder.current === active) recorder.current = null;
        void audio.close();
        if (context.current === audio) context.current = null;
        destination.stream.getTracks().forEach(t => t.stop());
        if (blob.size > 0) latest.current(blob, owner);
      };
      active.start(1000);
      setRecording(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Recording unavailable.");
    }
  };
  const cancelPreparation = () => { if (!recorder.current) { void context.current?.close(); context.current = null; } };
  return { prepare, capture, stop, cancelPreparation, recording, error };
}