import { createFileRoute, Link, type ErrorComponentProps } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { z } from "zod";
import { ArrowLeft, ChevronRight } from "lucide-react";
import { getLearningProfile } from "@/lib/learning-profile.functions";
import { PortalShell } from "@/components/vantage/portal-shell";
import { PageBody, PageHeader, Badge, EmptyState, MetricCard, MetricRow, Tabs, Panel, Avatar, btnClass } from "@/components/portal/ui";
import { PracticeHistory } from "@/components/vantage/academy/voice-practice";
import { LearningHistory } from "@/components/vantage/academy/learning-history";

const options = (id: string) => queryOptions({ queryKey: ["learning-profile", id], queryFn: () => getLearningProfile({ data: { profileId: id } }), staleTime: 0 });
const TABS = ["courses", "homework", "quizzes", "practice", "calls"];
const RELEASE: Record<string, string> = { full: "Full release", conditional: "Conditional release", try_again: "Try again", failed: "Failed" };

export const Route = createFileRoute("/_authenticated/portal/team/$id")({
  validateSearch: (s: Record<string, unknown>) => ({ tab: TABS.includes(String(s["tab"])) ? String(s["tab"]) : "courses" }),
  loader: ({ context, params }) => {
    if (!z.string().uuid().safeParse(params.id).success) throw new Error("This profile link isn't valid.");
    return context.queryClient.ensureQueryData(options(params.id));
  },
  head: () => ({ meta: [{ title: "Team member profile — Vantage Portal" }, { name: "description", content: "A team member's info, course progress, homework and recordings." }, { name: "robots", content: "noindex" }] }),
  errorComponent: ({ error }: ErrorComponentProps) => <PortalShell><PageBody><EmptyState title="Profile not available" description={error instanceof Error ? error.message : "Couldn't open this profile."} action={<Link to="/portal/organization" className={btnClass("primary", "sm")}>Back to My Team</Link>} /></PageBody></PortalShell>,
  notFoundComponent: () => <PortalShell><PageBody><EmptyState title="Profile not found" action={<Link to="/portal/organization" className={btnClass("primary", "sm")}>Back to My Team</Link>} /></PageBody></PortalShell>,
  component: TeamMemberPage,
});

function Info({ label, value }: { label: string; value: React.ReactNode }) {
  return <div className="min-w-0"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-0.5 truncate text-sm">{value || "—"}</dd></div>;
}

function TeamMemberPage() {
  const { id } = Route.useParams();
  const { data } = useSuspenseQuery(options(id));
  const { tab } = Route.useSearch();
  const navigate = Route.useNavigate();
  const p = data.profile;
  const name = p.full_name || [p.first_name, p.last_name].filter(Boolean).join(" ") || "Team member";
  const completed = data.courses.filter(c => c.total > 0 && c.completed === c.total).length;
  const release = data.team?.releaseStatus ? RELEASE[data.team.releaseStatus] ?? data.team.releaseStatus : "Not released";
  return <PortalShell><PageBody>
    <Link to="/portal/organization" className={`${btnClass("ghost", "sm")} mb-3`}><ArrowLeft size={14} /> Back to My Team</Link>
    <div className="flex items-center gap-3"><Avatar name={name} size={40} /><div className="min-w-0 flex-1"><PageHeader title={name} description="Their info, courses, homework, quiz results and practice recordings." /></div></div>
    <div className="mb-5 flex flex-wrap gap-2">
      {data.team?.role && <Badge tone="gold" className="capitalize">{data.team.role.replace("_", " ")}</Badge>}
      <Badge tone={p.is_active === false ? "neutral" : "green"}>{p.is_active === false ? "Inactive" : "Active"}</Badge>
      <Badge tone="blue">{release}</Badge>
      <Badge tone="neutral">{p.licensed ? "Licensed" : "Not licensed"}</Badge>
    </div>
    <Panel className="mb-6">
      <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Info label="Email" value={p.email ? <a href={`mailto:${p.email}`} className="hover:underline">{p.email}</a> : null} />
        <Info label="Phone" value={p.phone ? <a href={`tel:${p.phone}`} className="hover:underline">{p.phone}</a> : null} />
        <Info label="State" value={p.resident_state || p.state} />
        <Info label="NPN" value={p.npn} />
        <Info label="Upline" value={data.team?.upline} />
        <Info label="Recruiter" value={data.team?.recruiter} />
        <Info label="Team" value={p.teams?.name} />
        <Info label="Joined" value={p.created_at ? new Date(p.created_at).toLocaleDateString() : null} />
        {p.recruiting_slug && <Info label="Recruiting link" value={`/join/${p.recruiting_slug}`} />}
      </dl>
    </Panel>
    <MetricRow className="mb-6">
      <MetricCard accent label="Courses complete" value={`${completed}/${data.courses.length}`} hint="Academy courses finished" />
      <MetricCard label="Homework submitted" value={data.homework} hint={`${data.approved} approved`} />
      <MetricCard label="Practice calls" value={data.practice} hint={`${data.gradedCalls} calls scored`} />
      <MetricCard label="Quizzes passed" value={data.passedQuizzes} hint="Knowledge checks" />
    </MetricRow>
    <Tabs className="mb-5" value={tab} onChange={(v) => { void navigate({ search: { tab: v } }); }} tabs={[{ value: "courses", label: "Courses" }, { value: "homework", label: "Homework" }, { value: "quizzes", label: "Quizzes" }, { value: "practice", label: "Practice attempts" }, { value: "calls", label: "All recordings" }]} />
    {tab === "courses" ? <section className="divide-y divide-border" aria-label="Course progress">{!data.courses.length && <EmptyState title="No courses started yet" />}{data.courses.map(course => <article key={course.id} className="space-y-3 py-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">{course.title}</h2><p className="mt-1 text-xs text-muted-foreground">{course.completed} of {course.total} lessons complete{course.score !== null ? ` · Final score ${Math.round(course.score)}%` : ""}</p></div><Badge tone={course.total > 0 && course.percent === 100 ? "green" : "gold"}>{course.total > 0 && course.percent === 100 ? "Complete" : `${course.percent}%`}</Badge></div><progress max={100} value={course.percent} aria-label={`${course.title} completion`} className="h-2 w-full overflow-hidden rounded-sm [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary [&::-moz-progress-bar]:bg-primary" />{course.slug && <Link to="/portal/academy/courses/$slug" params={{ slug: course.slug }} className={btnClass("ghost", "sm")}>View course<ChevronRight size={14} /></Link>}</article>)}</section> : tab === "practice" ? <PracticeHistory profileId={id} /> : <LearningHistory key={tab} profileId={id} kind={tab === "homework" ? "homework" : tab === "quizzes" ? "quizzes" : "calls"} />}
  </PageBody></PortalShell>;
}
