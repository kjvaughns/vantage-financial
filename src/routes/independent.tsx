import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicShell } from "@/components/vantage/brand";
import { INSURACLOUD_AGENT_URL, INSURACLOUD_DISCORD_URL } from "@/lib/applicant-birth-date";

const DESC =
  "You're hired as an independent agent. InsuraCloud gives you everything you need to launch on your own schedule: contracting, training, leads and tools, all in one place.";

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
  {
    title: "Create your InsuraCloud account",
    text: "Use the button below to get set up under Vantage.",
    label: "Start my InsuraCloud setup",
    href: INSURACLOUD_AGENT_URL,
  },
  {
    title: "Join the InsuraCloud Discord",
    text: "For support, training and updates.",
    label: "Join the InsuraCloud Discord",
    href: INSURACLOUD_DISCORD_URL,
  },
];

function IndependentPage() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-[860px] px-6 pt-14 pb-24 md:px-8">
        <div className="text-center">
          <div className="vantage-eyebrow-pill mb-4 inline-flex">Independent agent</div>
          <h1 className="font-display text-[clamp(36px,6vw,58px)] leading-[0.96]">
            You're hired as an independent agent
          </h1>
          <p className="mx-auto mt-4 max-w-[620px] text-[16px] leading-relaxed text-vantage-muted">
            Congratulations! You've been approved to join Vantage Financial as an independent agent
            through InsuraCloud.
          </p>
          <p className="mx-auto mt-3 max-w-[620px] text-[16px] leading-relaxed text-vantage-muted">
            InsuraCloud gives you everything you need to launch on your own schedule: contracting,
            training, leads and tools, all in one place.
          </p>
        </div>
        <ol className="mt-10 grid gap-4">
          {STEPS.map((s, i) => (
            <li
              key={s.href}
              className="grid gap-4 rounded-2xl border border-white/10 bg-white/[0.03] p-6 sm:flex sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="text-[13px] uppercase tracking-wide text-vantage-muted">
                  Step {i + 1}
                </div>
                <h2 className="mt-1 text-[20px] font-semibold">{s.title}</h2>
                <p className="mt-1 text-[15px] text-vantage-muted">{s.text}</p>
              </div>
              <a
                href={s.href}
                target="_blank"
                rel="noopener noreferrer"
                className="vantage-btn-primary shrink-0 px-6 py-3.5 text-center text-[15px]"
              >
                {s.label} →
              </a>
            </li>
          ))}
        </ol>
        <p className="mt-8 text-center text-[13.5px] text-vantage-faint">
          Questions? Just reply to the email that sent you here.
        </p>
        <div className="mt-6 text-center">
          <Link to="/" className="vantage-btn-ghost px-6 py-3.5 text-[15px]">
            Back to Vantage →
          </Link>
        </div>
      </div>
    </PublicShell>
  );
}
