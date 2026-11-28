import { createFileRoute, Link } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getLearningProfile } from "@/lib/learning-profile.functions";
import { PortalShell } from "@/components/vantage/portal-shell";
import { PageBody, PageHeader, Badge, EmptyState, btnClass } from "@/components/portal/ui";
import { VoicePractice } from "@/components/vantage/academy/voice-practice";

const options = () => queryOptions({ queryKey: ["learning-profile"], queryFn: () => getLearningProfile(), staleTime: 0 });
export const Route = createFileRoute("/_authenticated/portal/practice")({
  loader: ({ context }) => context.queryClient.ensureQueryData(options()),
  head: () => ({ meta: [{ title: "On-Demand AI Sales Coach — Vantage Financial" }, { name: "description", content: "Practice a live sales conversation with a Vantage AI prospect and review your saved recordings." }, { property: "og:title", content: "On-Demand AI Sales Coach — Vantage Financial" }, { property: "og:description", content: "Personal sales practice, saved recordings and Gold Standard feedback." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: PracticePage,
});
function PracticePage() {
  const { data } = useSuspenseQuery(options());
  return <PortalShell><PageBody><PageHeader title="On-demand practice" actions={<Link to="/portal/profile" search={{ tab: "practice" }} className={btnClass("secondary", "sm")}>My practice history</Link>} /><div className="mb-5 flex flex-wrap gap-2"><Badge tone="gold">Vantage AI Sales Coach</Badge><Badge>Practice only · no homework credit</Badge></div>{data.practiceDayId ? <VoicePractice dayId={data.practiceDayId} practiceOnly canSubmit={false} isRelease={false} /> : <EmptyState title="Practice is temporarily unavailable" />}</PageBody></PortalShell>;
}