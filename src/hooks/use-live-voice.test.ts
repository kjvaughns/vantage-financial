import { describe, expect, it, vi } from "vitest";
import type { Conversation } from "@elevenlabs/client";
import { captureStreams } from "./use-live-voice";

describe("practice recording stream", () => {
  it("mixes both SDK analysers in the existing output context and releases every tap", () => {
    const micTrack = { stop: vi.fn() };
    const mixedTrack = { stop: vi.fn() };
    const micDestination = { stream: { getTracks: () => [micTrack] } } as unknown as MediaStreamAudioDestinationNode;
    const mixedDestination = { stream: { getTracks: () => [mixedTrack] } } as unknown as MediaStreamAudioDestinationNode;
    const microphoneSource = { connect: vi.fn(), disconnect: vi.fn() } as unknown as MediaStreamAudioSourceNode;
    const outputContext = {
      createMediaStreamDestination: vi.fn(() => mixedDestination),
      createMediaStreamSource: vi.fn(() => microphoneSource),
    } as unknown as AudioContext;
    const input = {
      context: { createMediaStreamDestination: vi.fn(() => micDestination) } as unknown as AudioContext,
      connect: vi.fn(),
      disconnect: vi.fn(),
    } as unknown as AnalyserNode;
    const output = { context: outputContext, connect: vi.fn(), disconnect: vi.fn() } as unknown as AnalyserNode;
    const conversation = {
      input: { getAnalyser: () => input },
      output: { getAnalyser: () => output },
    } as unknown as Conversation;

    const captured = captureStreams(conversation);

    expect(captured.stream).toBe(mixedDestination.stream);
    expect(input.connect).toHaveBeenCalledWith(micDestination);
    expect(outputContext.createMediaStreamSource).toHaveBeenCalledWith(micDestination.stream);
    expect(microphoneSource.connect).toHaveBeenCalledWith(mixedDestination);
    expect(output.connect).toHaveBeenCalledWith(mixedDestination);

    captured.release();
    expect(input.disconnect).toHaveBeenCalledWith(micDestination);
    expect(microphoneSource.disconnect).toHaveBeenCalled();
    expect(output.disconnect).toHaveBeenCalledWith(mixedDestination);
    expect(micTrack.stop).toHaveBeenCalledOnce();
    expect(mixedTrack.stop).toHaveBeenCalledOnce();
  });
});
