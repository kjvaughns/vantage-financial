import { createFileRoute, Link } from "@tanstack/react-router";
import { VslRequired } from "@/components/vantage/vsl-required";
import { CalBookingCard } from "@/components/vantage/cal-booking-card";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { UnlicensedNextSteps } from "@/components/vantage/next-steps-sections";
import { InterviewLockedCard } from "@/components/vantage/interview-locked-card";
import { getRescheduleDetails } from "@/lib/reschedule.functions";
import { PublicShell } from "@/components/vantage/brand";
import { trackApplicationLead } from "@/lib/meta-pixel";
import {
  getOverviewBooking,
  getSchedulingContext,
  markScheduled,
} from "@/lib/applications.functions";

export const Route = createFileRoute("/application-complete/unlicensed/$token")({
  head: () => ({
    meta: [
      { title: "You're in — here's your next step" },
      { name: "description", content: "Your Vantage application is in. Here's what happens next." },
      { property: "og:title", content: "You're in — here's your next step" },
      {
        property: "og:description",
        content: "Book your 1:1 interview and get a head start on licensing.",
      },
      { name: "robots", content: "noindex" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ params }) => {
    const [ctx, details] = await Promise.all([
      getSchedulingContext({ data: { token: params.token } }),
      getRescheduleDetails({ data: { token: params.token } }),
    ]);
    return { ctx, bookingLocked: details.found && details.bookingLocked };
  },
  component: UnlicensedComplete,
});

function UnlicensedComplete() {
  const { ctx, bookingLocked } = Route.useLoaderData();
  const { token } = Route.useParams();
  const mark = useServerFn(markScheduled);
  const resolveBooking = useServerFn(getOverviewBooking);
  const [firstName, setFirstName] = useState(ctx.first_name || "there");
  const [booked, setBooked] = useState(false);

  // Deep-link the exact Monday slot they chose on the application, pre-filled
  const bookingQuery = useQuery({
    queryKey: ["overview-booking", token],
    queryFn: () => resolveBooking({ data: { token, base_url: "" } }),
    enabled: ctx.found,
    retry: false,
  });

  // Fire the Meta Pixel conversion on success-page load.
  useEffect(() => {
    trackApplicationLead(token, false);
  }, [token]);

  useEffect(() => {
    if (!ctx.first_name) {
      setFirstName(sessionStorage.getItem("vantage_applicant_first") || "there");
    }
    if (sessionStorage.getItem(`vantage_booked_${token}`)) setBooked(true);
  }, [ctx.first_name, token]);

  if (!ctx.found) {
    return (
      <PublicShell>
        <div className="mx-auto max-w-[720px] px-6 pt-24 pb-24 text-center md:px-8">
          <h1 className="font-display text-[clamp(36px,6vw,58px)] leading-none">Link expired</h1>
          <p className="mt-4 text-vantage-muted">
            We couldn't find your application. Please re-apply.
          </p>
          <div className="mt-6">
            <Link to="/apply" className="vantage-btn-primary px-6 py-3.5">
              Start over →
            </Link>
          </div>
        </div>
      </PublicShell>
    );
  }


  return (
    <PublicShell>
      <div className="mx-auto max-w-[820px] px-6 pt-14 pb-24 md:px-8">
        <VslRequired token={token} />
        <div className="text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-full bg-vantage-gold text-[26px] text-vantage-card shadow-[0_0_40px_rgba(201,168,76,0.5)]">
            ✓
          </div>
          <div className="vantage-eyebrow-pill mb-4 inline-flex">Application received</div>
          <h1 className="font-display text-[clamp(36px,6vw,58px)] leading-[0.96]">
            You're in, {firstName} — here's your next step
          </h1>
          <p className="mx-auto mt-4 max-w-[560px] text-[16px] leading-relaxed text-vantage-muted">
            {bookingLocked
              ? "We've got your application. Here's how to get ready for your license and your interview."
              : "We've got your application. The next step is your call with us — and you can get a head start on licensing today so you're never waiting on us to move."}
          </p>
        </div>

        {bookingLocked ? <InterviewLockedCard firstName={firstName} /> : <CalBookingCard
          token={token}
          chosenIso={bookingQuery.data?.requested_overview_at ?? null}
          scheduled={String(ctx.scheduling_status ?? "").includes("sched")}
        />}

        <UnlicensedNextSteps firstName={firstName} bookingLocked={bookingLocked} />
      </div>
    </PublicShell>
  );
}
