/** Short-lived, file-bound preview grants, issued only after Academy editor authorization. */
export const DRIVE_PREVIEW_SECONDS = 6 * 60 * 60;
const STREAM_CHUNK_BYTES = 8 * 1024 * 1024;

export function boundedDriveRange(range: string | null) {
  const match = /^bytes=(\d*)-(\d*)$/.exec(range ?? "bytes=0-");
  if (!match || (!match[1] && !match[2])) return null;
  if (!match[1]) {
    const suffix = Number(match[2]);
    return Number.isSafeInteger(suffix) && suffix > 0 ? `bytes=-${Math.min(suffix, STREAM_CHUNK_BYTES)}` : null;
  }
  const start = Number(match[1]);
  const end = match[2] ? Number(match[2]) : start + STREAM_CHUNK_BYTES - 1;
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || end < start) return null;
  return `bytes=${start}-${Math.min(end, start + STREAM_CHUNK_BYTES - 1)}`;
}

async function key(secret: string) {
  return crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign", "verify"]);
}

export async function signDrivePreview(id: string, secret: string, now = Date.now()) {
  const expires = Math.floor(now / 1000) + DRIVE_PREVIEW_SECONDS;
  const signature = await crypto.subtle.sign("HMAC", await key(secret), new TextEncoder().encode(`${id}:${expires}`));
  const hex = Array.from(new Uint8Array(signature), b => b.toString(16).padStart(2, "0")).join("");
  return `${expires}.${hex}`;
}

export async function verifyDrivePreview(id: string, token: string, secret: string, now = Date.now()) {
  const match = /^(\d+)\.([a-f0-9]{64})$/.exec(token);
  if (!match?.[1] || !match[2]) return false;
  const expires = Number(match[1]);
  const current = Math.floor(now / 1000);
  if (expires <= current || expires > current + DRIVE_PREVIEW_SECONDS) return false;
  const signature = Uint8Array.from(match[2].match(/../g) ?? [], h => parseInt(h, 16));
  return crypto.subtle.verify("HMAC", await key(secret), signature, new TextEncoder().encode(`${id}:${expires}`));
}

/** Drive often labels large MOV/MP4 downloads as generic binary data. */
export function drivePlaybackType(type: string, disposition: string) {
  if (type && !type.startsWith("application/octet-stream")) return type;
  if (/\.mov(?:[";]|$)/i.test(disposition)) return "video/quicktime";
  return "video/mp4";
}

/** Bound downloads before allocating: server memory must not scale with video size. */
export async function readMediaWithinLimit(response: Response, maxBytes: number): Promise<ArrayBuffer | null> {
  if (Number(response.headers.get("content-length")) > maxBytes) {
    await response.body?.cancel();
    return null;
  }
  const reader = response.body?.getReader();
  if (!reader) return null;
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) { await reader.cancel(); return null; }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  if (!size) return null;
  const result = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { result.set(chunk, offset); offset += chunk.byteLength; }
  return result.buffer;
}