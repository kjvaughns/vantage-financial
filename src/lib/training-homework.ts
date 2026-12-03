export const MAX_HOMEWORK_VERSIONS = 2;

const MODE_LABELS: Record<string, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

/** Name the difficulty mode a homework recording was made in; null when the submission has no recorded mode. */
export function homeworkModeLabel(difficulty: string | null | undefined): string | null {
  if (!difficulty) return null;
  return MODE_LABELS[difficulty.trim().toLowerCase()] ?? null;
}

/** Count only recordings still awaiting review; archived attempts stay in history. */
export function validateHomeworkVersions(pendingIds: string[], replaceId?: string): void {
  if (replaceId) {
    if (!pendingIds.includes(replaceId)) throw new Error("That homework version is no longer waiting for review.");
    return;
  }
  if (pendingIds.length >= MAX_HOMEWORK_VERSIONS) {
    throw new Error("You can submit up to 2 homework versions. Replace a waiting version or wait for review.");
  }
}

/** Accept recording-file shares, not Drive folders or lookalike hosts. */
export function isGoogleDriveRecordingLink(value: string): boolean {
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || url.hostname !== "drive.google.com" || url.username || url.password || url.port) return false;
    return /^\/file\/d\/[A-Za-z0-9_-]+(?:\/(?:view|preview))?\/?$/.test(url.pathname) ||
      (["/open", "/uc"].includes(url.pathname) && /^[A-Za-z0-9_-]+$/.test(url.searchParams.get("id") ?? ""));
  } catch {
    return false;
  }
}

export function validateHomeworkRecording(isRelease: boolean, link: string | null | undefined, filePath?: string | null): void {
  void isRelease; // Release calls need a recording too.
  if (filePath || !link || !isGoogleDriveRecordingLink(link)) {
    throw new Error("Paste a Google Drive shareable link to your recording. Direct uploads and ChatGPT share links are not accepted.");
  }
}