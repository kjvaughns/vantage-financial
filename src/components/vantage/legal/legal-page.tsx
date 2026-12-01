import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { PublicShell } from "@/components/vantage/brand";

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <PublicShell>
      <div className="mx-auto max-w-[820px] px-6 pt-14 pb-24 md:px-8">
        <div className="vantage-eyebrow-pill mb-4 inline-flex">Legal</div>
        <h1 className="font-display text-[clamp(36px,6vw,58px)] leading-[0.96]">{title}</h1>
        <p className="mt-3 text-sm text-vantage-muted">Last updated {updated}</p>
        <div className="mt-10 space-y-8 text-[15px] leading-relaxed text-vantage-ivory/90 [&_h2]:font-display [&_h2]:text-[28px] [&_h2]:text-vantage-gold [&_h2]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1.5 [&_p]:mb-3 [&_a]:text-vantage-gold [&_a]:underline">
          {children}
        </div>
        <div className="mt-12 flex flex-wrap gap-3">
          <Link to="/privacy" className="vantage-btn-ghost px-5 py-3 text-sm">Privacy Policy</Link>
          <Link to="/terms" className="vantage-btn-ghost px-5 py-3 text-sm">Terms of Service</Link>
          <Link to="/" className="vantage-btn-ghost px-5 py-3 text-sm">Back to Vantage →</Link>
        </div>
      </div>
    </PublicShell>
  );
}
