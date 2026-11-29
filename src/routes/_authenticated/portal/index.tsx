import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowRight,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  CircleUserRound,
  ClipboardCheck,
  Clock3,
  ListTodo,
  Target,
  UserPlus,
  Users,
} from "lucide-react";
import { PortalShell } from "@/components/vantage/portal-shell";
import { getCalendar, getDashboard, getMe, getMyOnboarding } from "@/lib/portal.functions";
import { RecruitingLinkCard } from "@/components/vantage/recruiting-link-card";
import { ONBOARDING_STEP_ORDER } from "@/lib/onboarding";
import {
  PageHeader,
  PageBody,
  Panel,
  MetricRow,
  MetricCard,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  CardSkeleton,
  MetricSkeleton,
} from "@/components/portal/ui";

export const Route = createFileRoute("/_authenticated/portal/")({
  head: () => ({
    meta: [
      { title: "Dashboard — Vantage Portal" },
      { name: "description", content: "Your Vantage recruiting activity, upcoming schedule, onboarding progress, and next actions." },
      { property: "og:title", content: "Dashboard — Vantage Portal" },
      { property: "og:description", content: "Your Vantage recruiting activity, upcoming schedule, and team support." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DashboardPage,
});

const QUICK_ACTIONS = [
  { to: "/portal/applicants", label: "View applicants", description: "Review and move your pipeline", icon: Users },
  { to: "/portal/training", label: "Open Training Hub", description: "Lessons, quizzes, and AI practice", icon: Target },
  { to: "/portal/calendar", label: "Check calendar", description: "See interviews and important dates", icon: CalendarDays },
  { to: "/portal/tasks", label: "Manage tasks", description: "Keep every follow-up moving", icon: ListTodo },
] as const;

type UpcomingItem = {
  id: string;
  kind: "appointment" | "task";
  title: string;
  date: Date;
  applicantId?: string;
};

function DashboardPage() {
  const fn = useServerFn(getDashboard);
  const meFn = useServerFn(getMe);
  const calendarFn = useServerFn(getCalendar);
  const navigate = useNavigate();
  const onbFn = useServerFn(getMyOnboarding);
  const onbQ = useQuery({ queryKey: ["my-onboarding"], queryFn: () => onbFn() });
  const meQ = useQuery({ queryKey: ["me"], queryFn: () => meFn() });
  const [calendarRange] = useState(() => {
    const from = new Date();
    const to = new Date(from.getTime() + 30 * 86400_000);
    return { from: from.toISOString(), to: to.toISOString() };
  });
  const calendarQ = useQuery({
    queryKey: ["dashboard-upcoming", calendarRange.from, calendarRange.to],
    queryFn: () => calendarFn({ data: { ...calendarRange, scope: "mine" } }),
  });

  // New agents still land on onboarding first; the refreshed dashboard does not
  // alter any existing onboarding, training, or approval behavior.
  const needsOnboarding = !!onbQ.data?.hasOnboarding && !onbQ.data.complete;
  useEffect(() => {
    if (needsOnboarding) navigate({ to: "/portal/onboarding", replace: true });
  }, [needsOnboarding, navigate]);

  const dashboardQ = useQuery({ queryKey: ["dashboard"], queryFn: () => fn() });
  const { data, isLoading } = dashboardQ;
  const onb = onbQ.data;
  const onbDone = onb?.hasOnboarding ? onb.done ?? 0 : 0;
  const onbTotal = onb?.hasOnboarding ? onb.total ?? ONBOARDING_STEP_ORDER.length : ONBOARDING_STEP_ORDER.length;
  const onbComplete = onb?.hasOnboarding ? !!onb.complete : false;
  const onbPct = Math.round((onbDone / Math.max(1, onbTotal)) * 100);
  const firstName = meQ.data?.profile?.first_name;

  const upcoming: UpcomingItem[] = [
    ...(calendarQ.data?.appointments ?? [])
      .filter((item) => item.calendly_scheduled_at)
      .map((item) => ({
        id: `appointment-${item.id}`,
        kind: "appointment" as const,
        title: `${item.first_name ?? ""} ${item.last_name ?? ""}`.trim() || "Applicant interview",
        date: new Date(item.calendly_scheduled_at as string),
        applicantId: item.id,
      })),
    ...(calendarQ.data?.tasks ?? [])
      .filter((item) => item.due_at && !item.completed_at)
      .map((item) => ({
        id: `task-${item.id}`,
        kind: "task" as const,
        title: item.title,
        date: new Date(item.due_at as string),
      })),
  ]
    .sort((a, b) => a.date.getTime() - b.date.getTime())
    .slice(0, 5);

  if (needsOnboarding) {
    return (
      <PortalShell>
        <PageBody>
          <PageHeader title="Getting you set up…" description="Welcome to Vantage" />
          <div className="p-secondary">Taking you to your onboarding checklist…</div>
        </PageBody>
      </PortalShell>
    );
  }

  return (
    <PortalShell>
      <PageBody>
        <PageHeader
          title={firstName ? `Welcome back, ${firstName}` : "Welcome back"}
          description="Your recruiting pipeline, upcoming schedule, and next actions — all in one place."
          actions={
            <Link to="/portal/applicants">
              <Button variant="primary" size="sm">Open Applicants <ArrowRight className="h-3.5 w-3.5" aria-hidden /></Button>
            </Link>
          }
        />

        {isLoading ? (
          <SkeletonGrid />
        ) : dashboardQ.isError ? (
          <Panel>
            <ErrorState description="We couldn't load your dashboard right now." onRetry={() => dashboardQ.refetch()} />
          </Panel>
        ) : (
          <div className="space-y-5">
            <MetricRow>
              <MetricCard label="Active applicants" value={data?.counts.totalMine ?? 0} hint="People in your book" icon={<Users className="h-4 w-4" aria-hidden />} />
              <MetricCard label="New this week" value={data?.counts.newThisWeek ?? 0} hint="Fresh applications" icon={<UserPlus className="h-4 w-4" aria-hidden />} accent />
              <MetricCard label="Interviews booked" value={data?.counts.scheduled30d ?? 0} hint="Last 30 days" icon={<CalendarDays className="h-4 w-4" aria-hidden />} />
              <MetricCard label="Evaluations completed" value={data?.counts.evaluated30d ?? 0} hint="Last 30 days" icon={<ClipboardCheck className="h-4 w-4" aria-hidden />} />
            </MetricRow>

            <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.8fr)]">
              <div className="min-w-0 space-y-5">
                <RecruitingLinkCard />

                <Panel title="Quick actions" description="Jump straight into your most common work.">
                  <div className="grid gap-3 sm:grid-cols-2">
                    {QUICK_ACTIONS.map((action) => (
                      <Link
                        key={action.to}
                        to={action.to}
                        className="p-focus group flex items-center gap-3 rounded-[12px] border p-3.5 transition hover:-translate-y-0.5 hover:border-[var(--p-gold-line)] hover:bg-[var(--p-hover)]"
                        style={{ borderColor: "var(--p-border)", background: "var(--p-raised)" }}
                      >
                        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[10px]" style={{ background: "var(--p-gold-soft)", color: "var(--p-gold)" }}>
                          <action.icon className="h-[18px] w-[18px]" aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[14px] font-semibold">{action.label}</span>
                          <span className="p-muted mt-0.5 block truncate">{action.description}</span>
                        </span>
                        <ArrowUpRight className="h-4 w-4 shrink-0 transition group-hover:translate-x-0.5 group-hover:-translate-y-0.5" style={{ color: "var(--p-text-3)" }} aria-hidden />
                      </Link>
                    ))}
                  </div>
                </Panel>

                <Panel
                  title="Pipeline snapshot"
                  description="Applicants by current stage"
                  actions={<Link to="/portal/pipeline" className="p-secondary text-[12px] hover:underline">View pipeline <ArrowUpRight className="inline h-3 w-3" aria-hidden /></Link>}
                >
                  <div className="grid gap-3.5">
                    {(data?.stages ?? []).map((stage) => {
                      const count = data?.stageCounts[stage.id] ?? 0;
                      const max = Math.max(1, ...Object.values(data?.stageCounts ?? {}));
                      const pct = Math.max(count ? 4 : 0, (count / max) * 100);
                      return (
                        <div key={stage.id} className="flex items-center gap-3">
                          <div className="w-28 flex-none truncate text-[13px] sm:w-36" style={{ color: "var(--p-text-2)" }}>{stage.name}</div>
                          <div className="relative h-2 flex-1 overflow-hidden rounded-full" style={{ background: "var(--p-hover)" }}>
                            <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${pct}%`, background: stage.color || "var(--p-gold)" }} />
                          </div>
                          <div className="w-7 flex-none text-right font-[family-name:var(--font-display-ui)] text-[15px] font-semibold tabular-nums">{count}</div>
                        </div>
                      );
                    })}
                    {(data?.stages ?? []).length === 0 && <EmptyState title="No pipeline stages" description="No pipeline stages are configured yet." />}
                  </div>
                </Panel>
              </div>

              <div className="min-w-0 space-y-5">
                {onb?.hasOnboarding && (
                  <Panel
                    title="Your onboarding"
                    actions={<Link to="/portal/onboarding" className="p-secondary text-[12px] hover:underline">View checklist <ArrowUpRight className="inline h-3 w-3" aria-hidden /></Link>}
                  >
                    <div className="flex items-center gap-4">
                      <ProgressRing value={onbComplete ? 100 : onbPct} />
                      <div className="min-w-0">
                        <div className="p-card-title">{onbComplete ? "You're all set" : `${onbDone} of ${onbTotal} steps complete`}</div>
                        <div className="p-muted mt-1 leading-snug">{onbComplete ? "Your onboarding checklist is complete." : "Keep going — your next step is waiting."}</div>
                      </div>
                    </div>
                  </Panel>
                )}

                <Panel
                  title="Coming up"
                  description="Your next 30 days"
                  actions={<Link to="/portal/calendar" className="p-secondary text-[12px] hover:underline">Calendar <ArrowUpRight className="inline h-3 w-3" aria-hidden /></Link>}
                  bodyClassName="p-0"
                >
                  {calendarQ.isLoading ? (
                    <div className="p-secondary p-5">Loading your schedule…</div>
                  ) : upcoming.length === 0 ? (
                    <EmptyState title="Your schedule is clear" description="Booked interviews and open task due dates will appear here." />
                  ) : (
                    <div>
                      {upcoming.map((item) => {
                        const content = (
                          <>
                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px]" style={{ background: item.kind === "appointment" ? "var(--p-gold-soft)" : "var(--p-hover)", color: item.kind === "appointment" ? "var(--p-gold)" : "var(--p-text-2)" }}>
                              {item.kind === "appointment" ? <CircleUserRound className="h-4 w-4" aria-hidden /> : <ListTodo className="h-4 w-4" aria-hidden />}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[13.5px] font-medium">{item.title}</span>
                              <span className="p-muted mt-0.5 block">{formatUpcoming(item.date)} · {item.kind === "appointment" ? "Interview" : "Task"}</span>
                            </span>
                            <ArrowUpRight className="h-3.5 w-3.5 shrink-0" style={{ color: "var(--p-text-3)" }} aria-hidden />
                          </>
                        );
                        return item.applicantId ? (
                          <Link key={item.id} to="/portal/applicants/$applicantId" params={{ applicantId: item.applicantId }} className="flex items-center gap-3 border-b px-4 py-3 transition last:border-0 hover:bg-[var(--p-hover)] sm:px-5" style={{ borderColor: "var(--p-border)" }}>{content}</Link>
                        ) : (
                          <Link key={item.id} to="/portal/tasks" className="flex items-center gap-3 border-b px-4 py-3 transition last:border-0 hover:bg-[var(--p-hover)] sm:px-5" style={{ borderColor: "var(--p-border)" }}>{content}</Link>
                        );
                      })}
                    </div>
                  )}
                </Panel>

                {(data?.needsFollowUp ?? []).length > 0 && (
                  <Panel title="Needs follow-up" description="Pre-licensing check-ins overdue by more than a week." bodyClassName="p-0">
                    {(data?.needsFollowUp ?? []).slice(0, 4).map((person) => {
                      const days = person.last_follow_up_at ? daysSince(person.last_follow_up_at) : null;
                      return (
                        <Link key={person.id} to="/portal/applicants/$applicantId" params={{ applicantId: person.id }} className="flex items-center justify-between gap-3 border-b px-4 py-3 text-[13.5px] transition last:border-0 hover:bg-[var(--p-hover)] sm:px-5" style={{ borderColor: "var(--p-border)" }}>
                          <span className="truncate">{person.first_name} {person.last_name}</span>
                          <Badge tone="red">{days === null ? "Never contacted" : `${days}d overdue`}</Badge>
                        </Link>
                      );
                    })}
                    <Link to="/portal/applicants" className="p-secondary flex items-center justify-center gap-1.5 px-4 py-3 text-[12px] hover:underline">Review pre-licensing <ArrowRight className="h-3 w-3" aria-hidden /></Link>
                  </Panel>
                )}
              </div>
            </div>

            <Panel title="Recent activity" description="The latest updates across your applicants.">
              {(data?.feed ?? []).length === 0 ? (
                <EmptyState title="No activity yet" description="Once applicants come in, their updates will show up here." />
              ) : (
                <div className="grid gap-x-8 lg:grid-cols-2">
                  {(data?.feed ?? []).slice(0, 8).map((item) => {
                    const app = item.applicants as { first_name: string; last_name: string } | null;
                    const who = app ? `${app.first_name} ${app.last_name}` : "Applicant";
                    return (
                      <div key={item.id} className="flex items-start gap-3 border-b py-3 first:pt-0 last:border-0" style={{ borderColor: "var(--p-border)" }}>
                        <span className="mt-1.5 grid h-5 w-5 shrink-0 place-items-center rounded-full" style={{ background: "var(--p-gold-soft)" }}>
                          <span className="h-1.5 w-1.5 rounded-full" style={{ background: "var(--p-gold)" }} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[13.5px]"><span className="font-medium" style={{ color: "var(--p-gold-hi)" }}>{eventLabel(item.event_type)}</span><span style={{ color: "var(--p-text-3)" }}> · </span>{who}</div>
                          {item.summary && <div className="p-muted mt-0.5 truncate">{item.summary}</div>}
                        </div>
                        <div className="p-muted inline-flex shrink-0 items-center gap-1 text-[11px]"><Clock3 className="h-3 w-3" aria-hidden />{relative(item.created_at)}</div>
                      </div>
                    );
                  })}
                </div>
              )}
            </Panel>
          </div>
        )}
      </PageBody>
    </PortalShell>
  );
}

function ProgressRing({ value }: { value: number }) {
  const safeValue = Math.max(0, Math.min(100, value));
  return (
    <div className="relative grid h-16 w-16 shrink-0 place-items-center rounded-full" style={{ background: `conic-gradient(var(--p-gold) ${safeValue * 3.6}deg, var(--p-hover) 0deg)` }} aria-label={`${safeValue}% complete`}>
      <div className="grid h-12 w-12 place-items-center rounded-full" style={{ background: "var(--p-panel)" }}>
        {safeValue === 100 ? <CheckCircle2 className="h-5 w-5" style={{ color: "var(--p-gold)" }} aria-hidden /> : <span className="font-[family-name:var(--font-display-ui)] text-[14px] font-semibold tabular-nums">{safeValue}%</span>}
      </div>
    </div>
  );
}

function SkeletonGrid() {
  return (
    <div className="space-y-5">
      <MetricSkeleton />
      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.8fr)]">
        <div className="space-y-5"><CardSkeleton lines={2} /><CardSkeleton lines={4} /></div>
        <CardSkeleton lines={5} />
      </div>
    </div>
  );
}

function eventLabel(type: string) {
  const map: Record<string, string> = {
    application_submitted: "New application",
    evaluation_submitted: "Evaluation submitted",
    appointment_scheduled: "Appointment scheduled",
    stage_changed: "Stage updated",
    note: "Note added",
  };
  return map[type] ?? type.replace(/_/g, " ");
}

function daysSince(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400_000);
}

function relative(iso: string) {
  const elapsed = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(elapsed / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.floor(hours / 24)}d`;
}

function formatUpcoming(date: Date) {
  const today = new Date();
  const tomorrow = new Date(today.getTime() + 86400_000);
  const day = date.toDateString() === today.toDateString()
    ? "Today"
    : date.toDateString() === tomorrow.toDateString()
      ? "Tomorrow"
      : date.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  return `${day}, ${date.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" })}`;
}
