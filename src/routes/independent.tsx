import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicShell } from "@/components/vantage/brand";
import { INSURACLOUD_AGENT_URL, INSURACLOUD_DISCORD_URL } from "@/lib/applicant-birth-date";

const DESC = "You're launching as an independent agent. Get contracting, training, leads and tools through InsuraCloud.";

export const Route = createFileRoute("/independent")({
  head: () => ({
    meta: [
      { title: "Independent agent welcome — Vantage Financial" },
      { name: "description", content: DESC },
      { property: "og:title", content: "Independent agent welcome — Vantage Financial" },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: IndependentPage,
});

const STEPS = [
  { title: "Create your InsuraCloud account", text: "Sign up under Vantage to unlock contracting, training, leads and tools.", label: "Start my InsuraCloud setup", href: INSURACLOUD_AGENT_URL },
  { title: "Join the InsuraCloud Discord", text: "Get support, training and updates from the InsuraCloud community.", label: "Join the InsuraCloud Discord", href: INSURACLOUD_DISCORD_URL },
];

function IndependentPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-[860px] px-6 pt-14 pb-24 md:px-8">
        <div className="text-center">
          <div className="vantage-eyebrow-pill mb-4 inline-flex">Independent agent</div>
          <h1 className="font-display text-[clamp(36px,6vw,58px)] leading-[0.96]">Welcome — you're launching as an independent agent</h1>
          <p className="mx-auto mt-4 max-w-[580px] text-[16px] leading-relaxed text-vantage-muted">Everything you need comes through InsuraCloud: contracting, training, leads and tools.</p>
        </div>
        <ol className="mt-10 grid gap-4">
          {STEPS.map((s, i) => (
            <li key={s.href} className="grid gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-6 sm:flex sm:items-center sm:justify-between">
              <div className="min-w-0">
                <div className="text-[13px] uppercase tracking-wide text-vantage-muted">Step {i + 1}</div>
                <h2 className="mt-1 text-[20px] font-semibold">{s.title}</h2>
                <p className="mt-1 text-[15px] text-vantage-muted">{s.text}</p>
              </div>
              <a href={s.href} target="_blank" rel="noopener noreferrer" className="vantage-btn-primary shrink-0 px-6 py-3.5 text-center text-[15px]">{s.label} →</a>
            </li>
          ))}
        </ol>
        <div className="mt-10 text-center">
          <Link to="/" className="vantage-btn-ghost px-6 py-3.5 text-[15px]">Back to Vantage →</Link>
        </div>
      </div>
    </PublicShell>
  );
}
