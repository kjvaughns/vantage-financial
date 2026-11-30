/** Browser recordings may report Infinity until their last cluster is read. */
export function recordingDuration(native: number, saved: number, transcriptEndMs = 0): number {
  if (Number.isFinite(native) && native > 0) return native;
  return Math.max(Number.isFinite(saved) ? Math.max(0, saved) : 0, Number.isFinite(transcriptEndMs) ? Math.max(0, transcriptEndMs / 1000) : 0);
}