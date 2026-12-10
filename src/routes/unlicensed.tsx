import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicShell } from "@/components/vantage/brand";
import { UnlicensedNextSteps } from "@/components/vantage/next-steps-sections";
import { VslPlayer } from "@/components/vantage/vsl-player";

export const Route = createFileRoute("/unlicensed")({
  head: () => ({
    meta: [
      { title: "Unlicensed next steps — Vantage Financial" },
      { name: "description", content: "Start your licensing course, text Sarah, and join the Vantage Discord. Watch the career overview and read the Agent Cloud Insurance Career Guide." },
      { property: "og:title", content: "Unlicensed next steps — Vantage Financial" },
      { property: "og:description", content: "Start your licensing course, text Sarah, and join the Vantage Discord. Watch the career overview and read the Agent Cloud Insurance Career Guide." },
      { property: "og:type", content: "website" },
      { property: "og:image", content: "https://vantage-financial.net/vantage-logo-og.png" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: "Vantage Financial logo" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:image", content: "https://vantage-financial.net/vantage-logo-og.png" },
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
            Your interview runs on Mondays or Thursdays at 6:00 PM Central, where the team walks through the opportunity and answers
            every question. Here's exactly what to do before and after the call.
          </p>
        </div>
        <section className="mt-10" aria-labelledby="career-overview-heading">
          <div className="vantage-kicker mb-3">Start here</div>
          <h2 id="career-overview-heading" className="font-display text-[30px] leading-tight">Watch the career overview first</h2>
          <p className="mt-2 mb-5 text-[14.5px] leading-relaxed text-vantage-dim">If you haven't watched it yet, watch this video before you do anything else.</p>
          <VslPlayer />
        </section>
        <div className="mt-12"><UnlicensedNextSteps /></div>
        <div className="mt-8 text-center">
          <Link to="/" className="vantage-btn-ghost px-6 py-3.5 text-[15px]">Back to Vantage →</Link>
        </div>
      </div>
    </PublicShell>
  );
}
