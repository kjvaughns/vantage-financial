import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, ExternalLink, Link2, Share2, Users } from "lucide-react";
import { getMyRecruitingLink } from "@/lib/portal.functions";
import { Panel, Button, Badge } from "@/components/portal/ui";

function useOrigin() {
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  return origin;
}

function useRecruitingLink() {
  const getFn = useServerFn(getMyRecruitingLink);
  const q = useQuery({ queryKey: ["me", "recruiting-link"], queryFn: () => getFn() });
  const origin = useOrigin();
  const slug = q.data?.recruiting_slug ?? null;
  const link = slug && origin ? `${origin}/?ref=${slug}` : "";
  const canShare = typeof navigator !== "undefined" && !!navigator.share;
  return { q, slug, link, canShare };
}

async function copyText(text: string, done: () => void) {
  if (!text) return;
  try {
    await navigator.clipboard.writeText(text);
    done();
  } catch {
    /* Clipboard can be blocked; the visible link remains selectable. */
  }
}

async function shareLink(link: string) {
  if (!link) return;
  try {
    await navigator.share({ title: "Apply to Vantage Financial", url: link });
  } catch {
    /* Share cancelled or unsupported. */
  }
}

/** Personal recruiting links with compact, touch-friendly sharing actions. */
export function RecruitingLinkCard({ variant = "full" }: { variant?: "full" | "compact" }) {
  const { q, slug, link, canShare } = useRecruitingLink();
  const [copied, setCopied] = useState<"agent" | "agency" | null>(null);
  const agencyLink = link.replace("/?ref=", "/agency?ref=");

  function copy(kind: "agent" | "agency", value: string) {
    void copyText(value, () => {
      setCopied(kind);
      window.setTimeout(() => setCopied(null), 1600);
    });
  }

  return (
    <Panel
      padded={false}
      title={
        <span className="inline-flex items-center gap-2">
          <Link2 className="h-4 w-4" style={{ color: "var(--p-gold)" }} aria-hidden />
          Your recruiting links
        </span>
      }
      description={variant === "full" ? "Share an application with your name attached automatically." : undefined}
      actions={<Badge tone="gold"><Users className="h-3 w-3" aria-hidden />{q.data?.applicant_count ?? 0} applicants</Badge>}
      bodyClassName="p-0"
    >
      {q.isLoading ? (
        <div className="p-secondary px-5 py-4">Loading your links…</div>
      ) : !slug ? (
        <div className="p-secondary px-5 py-4">Your link is not set up yet — ask an administrator.</div>
      ) : (
        <div className="divide-y" style={{ borderColor: "var(--p-border)" }}>
          <LinkRow
            label="Agent application"
            description="For future licensed and unlicensed agents"
            link={link}
            copied={copied === "agent"}
            onCopy={() => copy("agent", link)}
            onShare={canShare ? () => void shareLink(link) : undefined}
            paused={!q.data?.can_receive_applicants}
          />
          {variant === "full" && (
            <LinkRow
              label="Agency application"
              description="For Builder and Owner opportunities"
              link={agencyLink}
              copied={copied === "agency"}
              onCopy={() => copy("agency", agencyLink)}
            />
          )}
        </div>
      )}
    </Panel>
  );
}

function LinkRow({
  label,
  description,
  link,
  copied,
  onCopy,
  onShare,
  paused,
}: {
  label: string;
  description: string;
  link: string;
  copied: boolean;
  onCopy: () => void;
  onShare?: () => void;
  paused?: boolean;
}) {
  return (
    <div className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:px-5">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="p-card-title">{label}</span>
          {paused && <Badge tone="amber">Paused</Badge>}
        </div>
        <div className="p-muted mt-0.5">{description}</div>
        <button
          type="button"
          className="p-focus mt-2 block max-w-full truncate text-left font-mono text-[12px]"
          style={{ color: "var(--p-text-3)" }}
          onClick={onCopy}
          title={link}
        >
          {link || "…"}
        </button>
      </div>
      <div className="flex shrink-0 flex-wrap items-center gap-2">
        <Button size="sm" variant="primary" onClick={onCopy} disabled={!link}>
          {copied ? <Check className="h-3.5 w-3.5" aria-hidden /> : <Copy className="h-3.5 w-3.5" aria-hidden />}
          {copied ? "Copied" : "Copy link"}
        </Button>
        {onShare && (
          <Button size="sm" variant="ghost" onClick={onShare} aria-label={`Share ${label}`}>
            <Share2 className="h-3.5 w-3.5" aria-hidden />
          </Button>
        )}
        <a
          href={link || "#"}
          target="_blank"
          rel="noreferrer noopener"
          aria-label={`Open ${label}`}
          className="p-focus inline-flex h-8 w-8 items-center justify-center rounded-[10px] border transition hover:bg-[var(--p-hover)]"
          style={{ borderColor: "var(--p-border)", color: "var(--p-text-2)" }}
        >
          <ExternalLink className="h-3.5 w-3.5" aria-hidden />
        </a>
      </div>
    </div>
  );
}
