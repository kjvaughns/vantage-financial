import { describe, expect, it, vi } from "vitest";
import { createConnectionChime } from "./connection-chime";

function cue() {
  const tone = { type: "sine", frequency: { setValueAtTime: vi.fn() }, connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn(), onended: null };
  const gain = { gain: { setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() }, connect: vi.fn(), disconnect: vi.fn() };
  const context = { currentTime: 10, destination: {}, resume: vi.fn().mockResolvedValue(undefined), close: vi.fn().mockResolvedValue(undefined), createOscillator: vi.fn(() => tone), createGain: vi.fn(() => gain) };
  return { chime: createConnectionChime(context as unknown as AudioContext), context, tone, gain };
}
describe("Confirmed voice connection cue", () => {
  it("does not ding during preparation or a failed startup", () => {
    const c = cue(); c.chime.prepare(); c.chime.close(); c.chime.connected();
    expect(c.context.resume).toHaveBeenCalledOnce();
    expect(c.tone.start).not.toHaveBeenCalled();
  });
  it("dings once on connection and routes only to the local speaker", () => {
    const c = cue(); c.chime.prepare(); c.chime.connected(); c.chime.connected();
    expect(c.tone.start).toHaveBeenCalledExactlyOnceWith(10);
    expect(c.gain.connect).toHaveBeenCalledExactlyOnceWith(c.context.destination);
    expect(c.tone.stop).toHaveBeenCalledExactlyOnceWith(10.26);
  });
});