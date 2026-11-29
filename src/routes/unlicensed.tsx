import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicShell } from "@/components/vantage/brand";
import { SarahContact } from "@/components/vantage/sarah-contact";
import { UnlicensedNextSteps } from "@/components/vantage/next-steps-sections";

export const Route = createFileRoute("/unlicensed")({
  head: () => ({
    meta: [
      { title: "Unlicensed next steps — Vantage Financial" },
      { name: "description", content: "Instead of a 1:1 interview, unlicensed candidates join a live group session on Mondays or Thursdays at 6:00 PM Central. Reserve your seat, join the Discord, and start your pre-licensing course with partner code VANTAGE." },
      { property: "og:title", content: "Unlicensed next steps — Vantage Financial" },
      { property: "og:description", content: "Instead of a 1:1 interview, unlicensed candidates join a live group session on Mondays or Thursdays at 6:00 PM Central. Reserve your seat, join the Discord, and start your pre-licensing course with partner code VANTAGE." },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PublicSteps,
});

function PublicSteps() {
  return (
    <PublicShell>
      <div className="mx-auto max-w-[860px] px-6 pt-14 pb-24 md:px-8">
        <div className="text-center">
          <div className="vantage-eyebrow-pill mb-4 inline-flex">Unlicensed track</div>
          <h1 className="font-display text-[clamp(36px,6vw,58px)] leading-[0.96]">Your next steps to get licensed</h1>
          <p className="mx-auto mt-4 max-w-[600px] text-[16px] leading-relaxed text-vantage-muted">
            No 1:1 interview for you — unlicensed candidates join a live group session on Mondays or
            Thursdays at 6:00 PM Central, where the team walks through the opportunity and answers
            every question. Here's exactly what to do before and after the call.
          </p>
        </div>
        <div className="mt-8"><UnlicensedNextSteps /></div>
        <SarahContact publicView firstName="there" />
        <div className="mt-8 text-center">
          <Link to="/" className="vantage-btn-ghost px-6 py-3.5 text-[15px]">Back to Vantage →</Link>
        </div>
      </div>
    </PublicShell>
  );
}
