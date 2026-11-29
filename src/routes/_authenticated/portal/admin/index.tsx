import { createFileRoute, Link } from "@tanstack/react-router";
import { PortalShell } from "@/components/vantage/portal-shell";
import { PageHeader, PageBody } from "@/components/portal/ui";

export const Route = createFileRoute("/_authenticated/portal/admin/")({
  head: () => ({ meta: [{ title: "Admin — Vantage Portal" }, { name: "robots", content: "noindex" }] }),
  component: AdminHome,
});

const CARDS: { to: "/portal/admin/users" | "/portal/admin/stages" | "/portal/admin/settings" | "/portal/admin/onboarding" | "/portal/admin/training" | "/portal/admin/gold-standard" | "/portal/admin/dialer"; label: string; desc: string; icon: string }[] = [
  { to: "/portal/admin/users", label: "Users & Roles", desc: "Grant admin, manager, or agent access; toggle activation and teams.", icon: "◐" },
  { to: "/portal/admin/gold-standard", label: "Gold Standard", desc: "Scripts, model calls and scoring rules the AI Call Coach judges against.", icon: "★" },
  { to: "/portal/admin/dialer", label: "Dialer Requests", desc: "See every agent's dialer login request and open the dialer sheet.", icon: "☎" },
  { to: "/portal/admin/training", label: "Training Review", desc: "Review homework, run release calls, and edit the training days.", icon: "▶" },
  { to: "/portal/admin/onboarding", label: "Onboarding & Training", desc: "Build the new agent checklist, weekly schedule, and shared links.", icon: "✓" },
  { to: "/portal/admin/stages", label: "Pipeline Stages", desc: "Configure the recruiting pipeline stages, colors, and order.", icon: "▤" },
  { to: "/portal/admin/settings", label: "System Settings", desc: "Global platform configuration and defaults.", icon: "⚙" },
];


function AdminHome() {
  return (
    <PortalShell>
      <PageBody>
        <PageHeader title="Admin" description="Manage users, recruiting stages, training, emails and settings for the whole agency." />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {CARDS.map((c) => (
            <Link key={c.to} to={c.to} className="p-panel p-focus flex items-start gap-3 px-4 py-4 transition-colors hover:[border-color:var(--p-border-strong)]">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px] text-[15px]" style={{ background: "var(--p-gold-soft)", color: "var(--p-gold)" }}>{c.icon}</span>
              <span className="min-w-0 flex-1">
                <span className="p-card-title block truncate">{c.label}</span>
                <span className="p-secondary mt-0.5 block text-[13px] leading-snug">{c.desc}</span>
              </span>
              <span className="shrink-0 text-[13px] font-semibold" style={{ color: "var(--p-gold)" }} aria-hidden>→</span>
            </Link>
          ))}
        </div>
      </PageBody>
    </PortalShell>
  );
}
