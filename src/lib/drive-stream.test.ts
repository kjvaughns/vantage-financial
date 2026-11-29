import { describe, expect, it } from "vitest";
import { boundedDriveRange, drivePlaybackType, readMediaWithinLimit, signDrivePreview, verifyDrivePreview } from "./drive-stream.server";

describe("large Drive video playback", () => {
  it("bounds seeks beyond 3 GB without truncating the recording itself", () => {
    expect(boundedDriveRange("bytes=3074129920-")).toBe("bytes=3074129920-3082518527");
    expect(boundedDriveRange(null)).toBe("bytes=0-8388607");
    expect(boundedDriveRange("bytes=0-1023")).toBe("bytes=0-1023");
    expect(boundedDriveRange("bytes=-1024")).toBe("bytes=-1024");
    expect(boundedDriveRange("bytes=50-10")).toBeNull();
    expect(boundedDriveRange("bytes=0-1,5-6")).toBeNull();
  });
  it("identifies the supplied large MOV as video instead of binary data", () => {
    expect(drivePlaybackType("application/octet-stream", 'attachment; filename="Trainning video .mov"')).toBe("video/quicktime");
  });
  it("streams rather than buffering a 3 GB recording", async () => {
    let cancelled = false;
    const response = new Response(new ReadableStream({ cancel() { cancelled = true; } }), { headers: { "content-length": "3146279241" } });
    expect(await readMediaWithinLimit(response, 32 * 1024 * 1024)).toBeNull();
    expect(cancelled).toBe(true);
  });
  it("bounds chunked downloads with no content length", async () => {
    const response = new Response(new ReadableStream({ start(c) { c.enqueue(new Uint8Array(8)); c.enqueue(new Uint8Array(8)); c.close(); } }));
    expect(await readMediaWithinLimit(response, 10)).toBeNull();
  });
  it("retains small cacheable files", async () => {
    expect(new Uint8Array(await readMediaWithinLimit(new Response(new Uint8Array([1, 2, 3])), 10) ?? new ArrayBuffer(0))).toEqual(new Uint8Array([1, 2, 3]));
  });
  it("binds preview grants to one file and expires them", async () => {
    const now = 1000000;
    const token = await signDrivePreview("file-one", "test-secret", now);
    expect(await verifyDrivePreview("file-one", token, "test-secret", now)).toBe(true);
    expect(await verifyDrivePreview("file-two", token, "test-secret", now)).toBe(false);
    expect(await verifyDrivePreview("file-one", token, "wrong-secret", now)).toBe(false);
    expect(await verifyDrivePreview("file-one", token, "test-secret", now + 21600000)).toBe(false);
    expect(await verifyDrivePreview("file-one", "invalid", "test-secret", now)).toBe(false);
  });
});