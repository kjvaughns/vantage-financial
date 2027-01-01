import { Link } from "@tanstack/react-router";
import { LICENSING_COST_RANGE } from "@/lib/interview-eligibility";
import { SARAH, sarahReadySmsHref } from "@/lib/sarah-support";

/** Shown instead of booking when an applicant said they can't cover the licensing cost yet. */
export function InterviewLockedCard({ firstName }: { firstName?: string | null }) {
  return (
    <section className="vantage-card vantage-card-gold mt-10 p-6 text-left md:p-8">
      <h2 className="font-display text-[clamp(26px,4vw,34px)] leading-tight text-vantage-ivory">Your 1:1 interview opens when you're ready</h2>
      <p className="mt-2 max-w-[600px] text-[14.5px] leading-relaxed text-vantage-dim">
        We hold interviews for people who can start their license. The course usually costs about {LICENSING_COST_RANGE}, paid to the
        course provider. When you have that ready, text {SARAH.name} and we'll open up your interview.
      </p>
      <div className="mt-5 flex flex-col gap-3 sm:flex-row">
        <a href={sarahReadySmsHref(firstName)} className="vantage-btn-primary px-6 py-3.5 text-center text-[15px]">Text Sarah: I'm ready</a>
        <Link to="/watch" search={{ ref: undefined }} className="vantage-btn-ghost px-6 py-3.5 text-center text-[15px]">Watch the opportunity video</Link>
      </div>
      <p className="mt-3 text-[12.5px] text-vantage-faint">On a computer? Text Sarah at {SARAH.phone}.</p>
    </section>
  );
}
