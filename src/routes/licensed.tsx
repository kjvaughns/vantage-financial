import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicShell } from "@/components/vantage/brand";
import { SarahContact } from "@/components/vantage/sarah-contact";
import { LicensedNextSteps } from "@/components/vantage/next-steps-sections";

export const Route = createFileRoute("/licensed")({
  head: () => ({
    meta: [
      { title: "Licensed next steps — Vantage Financial" },
      { name: "description", content: "Have your details ready, join the Discord, and follow the steps below to get contracted and writing." },
      { property: "og:title", content: "Licensed next steps — Vantage Financial" },
      { property: "og:description", content: "Have your details ready, join the Discord, and follow the steps below to get contracted and writing." },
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
          <div className="vantage-eyebrow-pill mb-4 inline-flex">Licensed next steps</div>
          <h1 className="font-display text-[clamp(36px,6vw,58px)] leading-[0.96]">Your next steps as a licensed agent</h1>
          <p className="mx-auto mt-4 max-w-[580px] text-[16px] leading-relaxed text-vantage-muted">Have your details ready, join the Discord, and follow the steps below to get contracted and writing.</p>
        </div>
        <div className="mt-8"><LicensedNextSteps /></div>
        <SarahContact publicView firstName="there" />
        <div className="mt-8 text-center">
          <Link to="/" className="vantage-btn-ghost px-6 py-3.5 text-[15px]">Back to Vantage →</Link>
        </div>
      </div>
    </PublicShell>
  );
}
