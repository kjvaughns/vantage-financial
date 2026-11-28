/** Local connection cue; routed only to speakers, never to the practice recording. */
export function createConnectionChime(context: AudioContext) {
  let played = false;
  let disposed = false;
  return {
    prepare() { if (!disposed) void context.resume().catch(() => {}); },
    connected() {
      if (played || disposed) return;
      played = true;
      try {
        const tone = context.createOscillator();
        const gain = context.createGain();
        const now = context.currentTime;
        tone.type = "sine";
        tone.frequency.setValueAtTime(880, now);
        gain.gain.setValueAtTime(0, now);
        gain.gain.linearRampToValueAtTime(0.07, now + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        tone.connect(gain); gain.connect(context.destination);
        tone.onended = () => { tone.disconnect(); gain.disconnect(); };
        tone.start(now); tone.stop(now + 0.26);
      } catch { /* A blocked cue must never prevent the call connecting. */ }
    },
    close() { if (disposed) return; disposed = true; void context.close().catch(() => {}); },
  };
}