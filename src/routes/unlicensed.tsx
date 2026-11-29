import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicShell } from "@/components/vantage/brand";
import { SarahContact } from "@/components/vantage/sarah-contact";
import { UnlicensedNextSteps } from "@/components/vantage/next-steps-sections";

export const Route = createFileRoute("/unlicensed")({
  head: () => ({
    meta: [
      { title: "Unlicensed next steps — Vantage Financial" },
      { name: "description", content: "Join the Discord, start your pre-licensing course with partner code VANTAGE, and work through the checklist below. Bring any questions to the group call." },
      { property: "og:title", content: "Unlicensed next steps — Vantage Financial" },
      { property: "og:description", content: "Join the Discord, start your pre-licensing course with partner code VANTAGE, and work through the checklist below. Bring any questions to the group call." },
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
          <div className="vantage-eyebrow-pill mb-4 inline-flex">Unlicensed next steps</div>
          <h1 className="font-display text-[clamp(36px,6vw,58px)] leading-[0.96]">Your next steps to get licensed</h1>
          <p className="mx-auto mt-4 max-w-[580px] text-[16px] leading-relaxed text-vantage-muted">Join the Discord, start your pre-licensing course with partner code VANTAGE, and work through the checklist below. Bring any questions to the group call.</p>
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
