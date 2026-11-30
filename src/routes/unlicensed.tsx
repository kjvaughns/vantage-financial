import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicShell } from "@/components/vantage/brand";
import { UnlicensedNextSteps } from "@/components/vantage/next-steps-sections";
import { VslPlayer } from "@/components/vantage/vsl-player";
import { Button } from "@/components/ui/button";
import { BookOpen, Download } from "lucide-react";
import careerGuide from "@/assets/agent-cloud-career-guide.pdf.asset.json";

export const Route = createFileRoute("/unlicensed")({
  head: () => ({
    meta: [
      { title: "Unlicensed next steps — Vantage Financial" },
      { name: "description", content: "Start your licensing course, text Sarah, and join the Vantage Discord. Watch the career overview and read the Agent Cloud Insurance Career Guide." },
      { property: "og:title", content: "Unlicensed next steps — Vantage Financial" },
      { property: "og:description", content: "Start your licensing course, text Sarah, and join the Vantage Discord. Watch the career overview and read the Agent Cloud Insurance Career Guide." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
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
        <section className="mt-10" aria-labelledby="career-overview-heading">
          <div className="vantage-kicker mb-3">Start here</div>
          <h2 id="career-overview-heading" className="font-display text-[30px] leading-tight">Watch the career overview first</h2>
          <p className="mt-2 mb-5 text-[14.5px] leading-relaxed text-vantage-dim">If you haven't watched it yet, watch this video before you do anything else.</p>
          <VslPlayer />
        </section>
        <div className="mt-12"><UnlicensedNextSteps /></div>
        <section className="mt-12">
          <div className="border-y border-vantage-gold/20 py-6">
            <h3 className="font-display text-[24px] leading-tight">Agent Cloud Insurance Career Guide</h3>
            <p className="mt-2 text-[14.5px] leading-relaxed text-vantage-dim">
              A 10-page guide to the insurance career, questions to ask an agency, and a seven-day exam-prep study plan. Check your state's requirements for any required approved education.
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button asChild><a href={careerGuide.url} target="_blank" rel="noopener noreferrer"><BookOpen />Read the guide</a></Button>
              <Button asChild variant="outline"><a href={careerGuide.url} download="Agent_Cloud_Career_Guide.pdf" target="_blank" rel="noopener noreferrer"><Download />Download PDF</a></Button>
            </div>
          </div>
        </section>
        <div className="mt-8 text-center">
          <Link to="/" className="vantage-btn-ghost px-6 py-3.5 text-[15px]">Back to Vantage →</Link>
        </div>
      </div>
    </PublicShell>
  );
}
