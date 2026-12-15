import { useEffect, useRef, useState } from "react";

/** Record the mixed agent/prospect stream supplied by the live voice SDK. */
export function usePracticeRecording(onRecording: (blob: Blob, owner: string | null) => void) {
  const latest = useRef(onRecording);
  latest.current = onRecording;
  const recorder = useRef<MediaRecorder | null>(null);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const stop = () => {
    const active = recorder.current;
    if (active && active.state !== "inactive") active.stop();
  };
  useEffect(() => () => stop(), []);
  const prepare = () => {
    if (!window.MediaRecorder || !window.AudioContext) throw new Error("This browser doesn't support recorded voice practice. Try Chrome or Safari.");
    setError(null);
  };
  /** owner binds the finished recording to the attempt that produced it, even if it arrives after a restart. */
  const capture = (stream: MediaStream, owner: string | null = null) => {
    try {
      const mime = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm"].find(type => MediaRecorder.isTypeSupported(type));
      if (!mime) throw new Error("This browser can't record this call. Try Chrome or Safari.");
      const active = new MediaRecorder(stream, { mimeType: mime });
      const parts: Blob[] = [];
      let failed = false;
      recorder.current = active;
      active.ondataavailable = e => { if (e.data.size) parts.push(e.data); };
      active.onerror = () => {
        failed = true;
        setRecording(false);
        setError("Recording stopped, but the roleplay is still connected. End the call and try again, or continue for practice only.");
      };
      active.onstop = () => {
        setRecording(false);
        const blob = new Blob(parts, { type: active.mimeType });
        if (recorder.current === active) recorder.current = null;
        if (!failed && blob.size > 0) latest.current(blob, owner);
      };
      active.start(1000);
      setRecording(true);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Recording unavailable.");
    }
  };
  const cancelPreparation = () => {};
  return { prepare, capture, stop, cancelPreparation, recording, error };
}
