import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { AudioLines, Settings, ChevronRight } from "lucide-react";
import { getLearningProfile } from "@/lib/learning-profile.functions";
import { PortalShell } from "@/components/vantage/portal-shell";
import { PageBody, PageHeader, Badge, EmptyState, MetricCard, MetricRow, Tabs, btnClass } from "@/components/portal/ui";
import { PracticeHistory } from "@/components/vantage/academy/voice-practice";
import { LearningHistory } from "@/components/vantage/academy/learning-history";

const options = () => queryOptions({ queryKey: ["learning-profile"], queryFn: () => getLearningProfile(), staleTime: 0 });
export const Route = createFileRoute("/_authenticated/portal/profile")({
  validateSearch: (s: Record<string, unknown>) => ({ tab: ["homework", "quizzes", "practice", "calls"].includes(String(s["tab"])) ? String(s["tab"]) : "courses" }),
  loader: ({ context }) => context.queryClient.ensureQueryData(options()),
  head: () => ({ meta: [{ title: "My Profile & Progress — Vantage Financial" }, { name: "description", content: "Your Vantage course completion, homework, knowledge checks and recorded practice history." }, { property: "og:title", content: "My Profile & Progress — Vantage Financial" }, { property: "og:description", content: "Personal course progress, homework scores and practice recordings." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: ProfilePage,
});

function ProfilePage() {
  const { data } = useSuspenseQuery(options());
  const { tab } = Route.useSearch();
  const navigate = useNavigate();
  const completed = data.courses.filter(c => c.total > 0 && c.completed === c.total).length;
  const name = data.profile?.full_name || [data.profile?.first_name, data.profile?.last_name].filter(Boolean).join(" ") || "My Profile";
  return <PortalShell><PageBody>
    <PageHeader title={name} description="Your courses, homework, quiz results and practice recordings in one place." actions={<><Link to="/portal/training" search={{ tab: "practice" }} className={btnClass("primary", "sm")}><AudioLines size={15} /> Practice now</Link><Link to="/portal/settings" className={btnClass("ghost", "sm")}><Settings size={15} /> Edit profile</Link></>} />
    <MetricRow className="mb-6">
      <MetricCard accent label="Courses complete" value={`${completed}/${data.courses.length}`} hint="Academy courses finished" />
      <MetricCard label="Homework submitted" value={data.homework} hint={`${data.approved} approved`} />
      <MetricCard label="Practice calls" value={data.practice} hint={`${data.gradedCalls} calls scored`} />
      <MetricCard label="Quizzes passed" value={data.passedQuizzes} hint="Knowledge checks" />
    </MetricRow>
    <Tabs className="mb-5" value={tab as string} onChange={(v) => { void navigate({ to: "/portal/profile", search: { tab: v } }); }} tabs={[{ value: "courses", label: "Courses" }, { value: "homework", label: "Homework" }, { value: "quizzes", label: "Quizzes" }, { value: "practice", label: "Practice attempts" }, { value: "calls", label: "All recordings" }]} />
    {tab === "courses" ? <section className="divide-y divide-border" aria-label="Course progress">{!data.courses.length && <EmptyState title="No courses started yet" action={<Link to="/portal/academy" className={btnClass("primary", "sm")}>Open Academy</Link>} />}{data.courses.map(course => <article key={course.id} className="space-y-3 py-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="font-semibold">{course.title}</h2><p className="mt-1 text-xs text-muted-foreground">{course.completed} of {course.total} lessons complete{course.score !== null ? ` · Final score ${Math.round(course.score)}%` : ""}</p></div><Badge tone={course.total > 0 && course.percent === 100 ? "green" : "gold"}>{course.total > 0 && course.percent === 100 ? "Complete" : `${course.percent}%`}</Badge></div><progress max={100} value={course.percent} aria-label={`${course.title} completion`} className="h-2 w-full overflow-hidden rounded-sm [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:bg-primary [&::-moz-progress-bar]:bg-primary" />{course.slug && <Link to="/portal/academy/courses/$slug" params={{ slug: course.slug }} className={btnClass("ghost", "sm")}>{course.percent === 100 ? "Review course" : "Continue course"}<ChevronRight size={14} /></Link>}</article>)}</section> : tab === "practice" ? <PracticeHistory /> : <LearningHistory key={tab} kind={tab === "homework" ? "homework" : tab === "quizzes" ? "quizzes" : "calls"} />}
  </PageBody></PortalShell>;
}