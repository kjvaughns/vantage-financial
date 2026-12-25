import { useState } from "react";
import { Button, Modal, notify } from "@/components/portal/ui";
import { formatPhone } from "@/lib/phone";
import { interviewSmsHref } from "@/lib/interview-text";

export function InterviewTextDialog({ kind, phone, text, error, onClose }: {
  kind: "booking" | "same_day"; phone?: string | null; text: string; error: string | null; onClose: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const href = interviewSmsHref(phone, text);
  return <Modal title={kind === "booking" ? "Text booking confirmation" : "Text same-day confirmation"} onClose={onClose} width={520}>
    <div className="space-y-4">
      <p className="p-muted">To: {formatPhone(phone) || "No phone number saved"}</p>
      {error ? <p role="alert">{error}</p> : <p className="p-body whitespace-pre-wrap rounded-lg border p-4" style={{ borderColor: "var(--p-border)" }} data-testid="interview-text-preview">{text}</p>}
      <p className="p-muted text-[13px]">Review and send from your messaging app. Only check the confirmation once the applicant says they will attend.</p>
      {!error && <div className="flex flex-wrap gap-3">
        <Button disabled={!href} onClick={() => {
          const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
          const target = interviewSmsHref(phone, text, ios);
          if (target) window.location.href = target;
        }}>Open Messages</Button>
        <Button variant="ghost" onClick={async () => {
          try { await navigator.clipboard.writeText(text); setCopied(true); }
          catch { notify.error("Couldn't copy text", "Select the message above and copy it manually."); }
        }}>{copied ? "Copied" : "Copy text"}</Button>
      </div>}
      {!href && !error && <p className="p-muted">Add a valid phone number to open Messages. You can still copy the text.</p>}
      <p className="p-muted text-[13px]">No messaging app on this device? Copy the text and send it from your phone.</p>
    </div>
  </Modal>;
}
