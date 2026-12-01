import { getMe } from "@/lib/portal.functions";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, ChevronRight, Lock, Play, Users } from "lucide-react";
import { PortalShell } from "@/components/vantage/portal-shell";
import { Badge, Button, EmptyState, PageBody, PageHeader, Panel, ProgressBar, Tabs, TextSkeleton, btnClass, notify } from "@/components/portal/ui";
import { STATE_LABEL, STATE_TONE } from "@/components/vantage/training-panel";
import { getMyTraining, type TrainingDay, type TrainingSubmission } from "@/lib/training.functions";
import { VantageMedia, type VantageMediaHandle } from "@/components/media/VantageMedia";
import { PersonalLessonNotes } from "@/components/vantage/academy/personal-lesson-notes";
import { DayKnowledgeCheck } from "@/components/vantage/academy/day-knowledge-check";
import { getDayKnowledge, getLearningState, getTrainingHubContent, saveLearningProgress } from "@/lib/training-learning.functions";
import { NewContentBadge } from "@/components/vantage/new-content-badge";
import { PillarBars, ScoreRing, StatusBadge, SubmitCallForm, useReviewPolling } from "@/components/vantage/coach";
import { listMyReviews } from "@/lib/coach.functions";
import { PILLARS, scoreTone } from "@/lib/coach-scoring";
import { VoicePractice } from "@/components/vantage/academy/voice-practice";
import { getLearningProfile } from "@/lib/learning-profile.functions";
import { NeedsDrill } from "@/components/vantage/academy/needs-drill";
import { isNeedsAnalysisDay } from "@/lib/needs-drill";
import { TrainingReferenceLinks } from "@/components/vantage/academy/training-reference-links";

/** Call review tools live inside the AI Sales Coach tab. */
function CoachTab() {
  const navigate = useNavigate();
  const fn = useServerFn(listMyReviews);
  const q = useQuery({
    queryKey: ["coach-mine"],
    queryFn: () => fn(),
    refetchInterval: (qq) => ((qq.state.data?.reviews ?? []).some((r: any) => r.status !== "done" && r.status !== "failed") ? 8000 : false),
  });
  const weakest = Object.entries(q.data?.pillarAvg ?? {}).sort((a, b) => a[1] - b[1])[0]?.[0];
  return (
    <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
      <div className="space-y-4">
        <Panel title="Analyze a call">
          <p className="mb-4 text-[13.5px] text-muted-foreground">Upload a roleplay or live call. It's scored 1–10 on every pillar it covers — including how closely you stayed on script — against the Vantage script and model calls.</p>
          <SubmitCallForm onCreated={(id) => navigate({ to: "/portal/coach/$id", params: { id } })} />
        </Panel>
        <Panel title="Call history" padded={false}>
          {q.isLoading ? <div className="p-4"><TextSkeleton lines={4} /></div> : !q.data?.reviews.length ? (
            <EmptyState title="No calls yet" description="Submit your first call above to get your scorecard." />
          ) : (
            <ul>
              {q.data.reviews.map((r: any) => (
                <li key={r.id} className="border-b border-border last:border-0">
                  <PendingCoachReview review={r} onChange={() => { void q.refetch(); }} />
                  <Link to="/portal/coach/$id" params={{ id: r.id }} className="flex items-center gap-3 px-4 py-3 hover:bg-muted/30">
                    <div className="w-12 text-center text-[18px] font-semibold tabular-nums text-primary">{r.overall ?? "—"}</div>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[14px] font-medium">{r.title}</div>
                      <div className="text-[12px] text-muted-foreground">{r.call_type === "live" ? "Live call" : "Roleplay"} · {new Date(r.created_at).toLocaleDateString()}</div>
                    </div>
                    <StatusBadge status={r.status} />
                    <ChevronRight size={16} className="text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
      <div className="space-y-4 lg:sticky lg:top-4 lg:self-start">
        <Panel title="Your averages">
          {q.isLoading ? <TextSkeleton lines={6} /> : (
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <ScoreRing value={q.data?.overallAvg ?? null} label="Avg" />
                <div className="text-[13px]">
                  <div className="text-muted-foreground">{q.data?.reviews.length ?? 0} call{q.data?.reviews.length === 1 ? "" : "s"} analyzed</div>
                  {weakest && <div className="mt-1">Focus on: <span className="font-medium text-primary">{PILLARS.find((p) => p.key === weakest)?.label}</span></div>}
                </div>
              </div>
              <PillarBars scores={q.data?.pillarAvg ?? {}} />
            </div>
          )}
        </Panel>
        <Panel title="Team coaching">
          <p className="text-[13.5px] text-muted-foreground">Leaders: review and score your team's calls in one place.</p>
          <div className="mt-3"><Link to="/portal/coach/team" className={btnClass("secondary", "sm")}><Users size={14} aria-hidden /> Open team coaching</Link></div>
        </Panel>
      </div>
    </div>
  );
}

function PendingCoachReview({ review, onChange }: { review: { id: string; status: string }; onChange: () => void }) {
  useReviewPolling(review.id, review.status, onChange);
  return null;
}

/** On-demand AI Sales Coach lives inside the Training Hub as its own tab. */
function PracticeTab() {
  const q = useQuery({ queryKey: ["learning-profile"], queryFn: () => getLearningProfile(), staleTime: 0 });
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2"><Badge tone="gold">Vantage AI Sales Coach</Badge><Badge>Practice only · no homework credit</Badge></div>
        <Link to="/portal/profile" search={{ tab: "practice" }} className={btnClass("secondary", "sm")}>My practice history</Link>
      </div>
      {q.isLoading ? (
        <Panel><TextSkeleton lines={4} /></Panel>
      ) : q.error ? (
        <EmptyState title="Couldn't load practice" action={<Button onClick={() => q.refetch()}>Retry</Button>} />
      ) : q.data?.practiceDayId ? (
        <VoicePractice dayId={q.data.practiceDayId} practiceOnly canSubmit={false} isRelease={false} />
      ) : (
        <EmptyState title="Practice is temporarily unavailable" />
      )}
      <details className="border-t border-border pt-5">
        <summary className="cursor-pointer text-sm font-semibold">Call review & uploads</summary>
        <p className="mb-4 mt-2 text-sm text-muted-foreground">Upload another call, review all scorecards, and track your coaching averages.</p>
        <CoachTab />
      </details>
    </div>
  );
}

export const Route = createFileRoute("/_authenticated/portal/training")({
  validateSearch: (search: Record<string, unknown>) => {
    const requested = String(search["tab"]);
    return { tab: requested === "coach" ? "practice" : ["start", "practice"].includes(requested) ? requested : "days" };
  },
  head: () => ({
    meta: [{ title: "Training — Vantage Portal" }, { name: "description", content: "Watch live training lessons, pass each quiz, and submit up to two recorded roleplay versions for review." }, { property: "og:title", content: "Training — Vantage Portal" }, { property: "og:description", content: "Live lessons, knowledge checks, recorded AI roleplay attempts, and trainer-reviewed homework." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }],
  }),
  component: TrainingPage,
});

function TrainingPage() {
  const fetchFn = useServerFn(getMyTraining);
  const q = useQuery({ queryKey: ["my-training"], queryFn: () => fetchFn() });
  const [openId, setOpenId] = useState<string | null>(null);
  const { tab } = Route.useSearch();
  const navigate = useNavigate();
  const meFn = useServerFn(getMe);
  const meQ = useQuery({ queryKey: ["me"], queryFn: () => meFn() });
  const contentFn = useServerFn(getTrainingHubContent);
  const content = useQuery({ queryKey: ["training-hub-content"], queryFn: () => contentFn() });
  const canReview = (meQ.data?.roles ?? []).some((r: string) => ["super_admin", "admin", "manager", "leader"].includes(r));

  const track = q.data?.track ?? [];
  const approvedCount = track.filter((e) => e.state === "approved").length;
  const currentEntry = track.find((e) => e.state !== "approved" && e.state !== "locked");
  const pct = track.length ? Math.round((approvedCount / track.length) * 100) : 0;
  const preparationDone = content.data?.prerequisites.filter(l => l.completed).length ?? 0;
  const nextPreparation = content.data?.prerequisites.find(l => !l.completed);
  return (
    <PortalShell>
      <PageBody>
        <PageHeader
          title="Training Hub"
          description="Watch the lesson, pass the quiz, practice with the AI Sales Coach, then submit up to two recordings."
          actions={<>
            {canReview && <Link to="/portal/admin/training" className={btnClass("ghost", "sm")}><Users size={14} /> Training Admin</Link>}
            <Link to="/portal/profile" search={{ tab: "courses" }} className={btnClass("secondary", "sm")}>My progress</Link>
            {currentEntry && tab === "days" ? (
              <Button variant="primary" size="sm" onClick={() => setOpenId(currentEntry.day.id)}><Play size={14} /> Continue training</Button>
            ) : (
              <Link to="/portal/training" search={{ tab: "practice" }} className={btnClass("primary", "sm")}><Play size={14} /> Practice now</Link>
            )}
          </>}
        />
        <div className="p-panel mb-5 px-4 py-4 sm:px-5">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <Badge tone={q.data?.clearedAt ? "green" : "gold"} dot>{q.data?.clearedAt ? "Cleared to call" : q.data?.unlocked ? "In training" : "Getting started"}</Badge>
            <span className="p-secondary text-[13px]">{approvedCount} of {track.length} days approved</span>
          </div>
          <ProgressBar value={pct} label="Training progress" />
        </div>
        <Tabs
          className="mb-5"
          value={tab as "start" | "days" | "practice"}
          onChange={(v) => { void navigate({ to: "/portal/training", search: { tab: v } }); }}
          tabs={[{ value: "start", label: "Getting Started" }, { value: "days", label: "Sales Training" }, { value: "practice", label: "AI Sales Coach" }]}
        />
        {tab === "practice" ? (
          <PracticeTab />
        ) : tab === "start" ? (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">Getting Started</h2><Badge>{preparationDone} of {content.data?.prerequisites.length ?? 0} lessons complete</Badge></div>
            <TrainingReferenceLinks canEdit={(meQ.data?.roles ?? []).some((role: string) => ["admin", "super_admin"].includes(role))} />
            {content.error ? <EmptyState title="Couldn't load preparation lessons" action={<Button onClick={() => content.refetch()}>Retry</Button>} /> : content.isLoading ? <TextSkeleton lines={4} /> : content.data?.course ? <div className="p-panel divide-y divide-border px-4">{content.data.prerequisites.map((l, i) => <Link key={l.id} to="/portal/academy/courses/$slug" params={{ slug: content.data?.course?.slug ?? "vantage-onboarding-course" }} search={{ lesson: l.id }} className="flex items-center gap-3 py-4 text-sm hover:text-primary"><span className="text-xl tabular-nums text-primary">{l.completed ? <Check size={20} /> : String(i + 1).padStart(2, "0")}</span><span className="min-w-0 flex-1">{l.title}</span><Badge tone={l.completed ? "green" : "neutral"}>{l.completed ? "Complete" : "Watch lesson"}</Badge><ChevronRight size={16} /></Link>)}</div> : <EmptyState title="Preparation lessons aren't available yet" />}
            <div className="p-panel px-4 py-4 sm:px-5"><h3 className="mb-3 text-sm font-semibold">Preparation checklist</h3><ul className="space-y-2 text-sm text-muted-foreground"><li>Sales script and objection sheet ready</li><li>Quiet room, headset, and microphone ready</li><li>Join each lesson live during training; rewatch it here anytime</li><li>Pass the quiz, practice as much as you want, then choose up to two recorded roleplays for homework</li></ul><Link to="/portal/onboarding" className={`${btnClass("secondary", "sm")} mt-4`}>Open onboarding checklist</Link></div>
          </section>
        ) : q.isLoading ? (
          <Panel><TextSkeleton lines={5} /></Panel>
        ) : q.error ? (
          <Panel><EmptyState title="Couldn't load training" description={(q.error as Error).message} /></Panel>
        ) : !q.data?.unlocked ? (
          <Panel>
            <EmptyState
              title="Training unlocks after onboarding"
              description="Finish every onboarding step, including the Vantage Closer Course, and your training days will open here."
              action={<Link to="/portal/onboarding" className="text-primary underline">Go to onboarding</Link>}
            />
            {nextPreparation && content.data?.course && <Link to="/portal/academy/courses/$slug" params={{ slug: content.data.course.slug ?? "vantage-onboarding-course" }} search={{ lesson: nextPreparation.id }} className={btnClass("primary", "sm")}><Play size={14} /> {nextPreparation.title}</Link>}
          </Panel>
        ) : (
          <div className="space-y-2">
            {q.data?.releaseStatus === "conditional" ? (
              <Panel><div className="space-y-1 text-[14px]"><div className="flex items-center gap-2"><Badge tone="gold">Conditional release</Badge> You're cleared to call with conditions.</div>{q.data.releaseConditions && <p className="text-muted-foreground">Conditions: {q.data.releaseConditions}</p>}</div></Panel>
            ) : q.data?.releaseStatus === "try_again" ? (
              <Panel><div className="flex items-center gap-2 text-[14px]"><Badge tone="amber">Try again</Badge> Your trainer gave you another attempt at the release call.</div></Panel>
            ) : q.data?.releaseStatus === "failed" ? (
              <Panel><div className="flex items-center gap-2 text-[14px]"><Badge tone="red">Release not passed</Badge> Talk to your trainer about next steps.</div></Panel>
            ) : q.data?.clearedAt ? (
              <Panel><div className="flex items-center gap-2 text-[14px]"><Badge tone="green">Cleared to call</Badge> You passed your release call. Get on the phones.</div></Panel>
            ) : null}
            {track.map((entry) => {
              const current = openId ?? currentEntry?.day.id;
              return (
                <DayCard key={entry.day.id} entry={entry} open={current === entry.day.id} onToggle={() => setOpenId(current === entry.day.id ? "" : entry.day.id)} />
              );
            })}
          </div>
        )}
      </PageBody>
    </PortalShell>
  );
}

function DayCard({
  entry,
  open,
  onToggle,
}: {
  entry: { day: TrainingDay; state: keyof typeof STATE_LABEL; latest: any; pending: TrainingSubmission[] };
  open: boolean;
  onToggle: () => void;
}) {
  const { day, state, latest, pending } = entry;
  const locked = state === "locked";
  return (
    <div className={open ? "p-panel" : "p-panel overflow-hidden"}>
      <button
        type="button"
        onClick={locked ? undefined : onToggle}
        disabled={locked}
        aria-expanded={open}
        className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 text-left disabled:cursor-not-allowed disabled:opacity-60 sm:px-5"
      >
        <span className="flex min-w-0 items-center gap-2 text-[14px] font-medium">
          {locked ? <Lock size={14} aria-hidden className="shrink-0" /> : state === "approved" ? <Check size={14} aria-hidden className="shrink-0 text-[var(--p-green)]" /> : null}
          <span className="truncate">{day.day_label ? `${day.day_label} · ` : ""}{day.title}</span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <NewContentBadge createdAt={day.created_at} />
          <Badge tone={STATE_TONE[state]}>{STATE_LABEL[state]}</Badge>
          {!locked && <ChevronRight size={16} aria-hidden className={open ? "rotate-90 transition-transform" : "transition-transform"} />}
        </span>
      </button>
      {open && !locked && (
        <div className="border-t border-border px-4 py-4 sm:px-5">
          <DayBody day={day} state={state} latest={latest} pending={pending} />
        </div>
      )}
    </div>
  );
}

type StepKey = "watch" | "quiz" | "roleplay";

/** Clickable step switcher: shows one step of the day at a time so the page stays short. */
function DayStepLine({ flow, active, onSelect }: { flow: { key: StepKey; title: string; done: boolean }[]; active: StepKey; onSelect: (k: StepKey) => void }) {
  return (
    <ol aria-label="Day steps" className="flex flex-wrap items-center gap-2 text-[13px]">
      {flow.map((f, i) => {
        const isActive = f.key === active;
        return (
          <li key={f.key}>
            <button
              type="button"
              onClick={() => onSelect(f.key)}
              aria-current={isActive ? "step" : undefined}
              className="flex items-center gap-2 rounded-full border px-3 py-1.5 transition-colors"
              style={{
                borderColor: isActive ? "var(--p-gold)" : "var(--p-border)",
                background: isActive ? "var(--p-gold-soft)" : "var(--p-raised)",
                color: isActive ? "var(--p-gold-hi)" : f.done ? "var(--p-green)" : "var(--p-text-2)",
              }}
            >
              <span className="text-[11px] font-semibold tabular-nums" aria-hidden>{f.done ? "✓" : i + 1}</span>
              {f.title}
            </button>
          </li>
        );
      })}
    </ol>
  );
}

function DayBody({ day, state, latest, pending }: { day: TrainingDay; state: string; latest: any; pending: TrainingSubmission[] }) {
  const qc = useQueryClient();
  const knowledgeFn = useServerFn(getDayKnowledge);
  const learningFn = useServerFn(getLearningState);
  const progressFn = useServerFn(saveLearningProgress);
  const knowledge = useQuery({ queryKey: ["day-knowledge", day.id], queryFn: () => knowledgeFn({ data: { dayId: day.id } }), enabled: !day.is_release });
  const learning = useQuery({ queryKey: ["learning-state", "day", day.id], queryFn: () => learningFn({ data: { targetType: "day", targetId: day.id } }) });
  const [currentMs, setCurrentMs] = useState(0);
  const player = useRef<VantageMediaHandle>(null);
  const practiceReady = day.is_release || state === "approved" || state === "submitted" || (!!knowledge.data && (!knowledge.data.required || knowledge.data.passed));
  const complete = useMutation({ mutationFn: () => progressFn({ data: { targetType: "day", targetId: day.id, positionMs: Math.floor(currentMs), complete: true } }), onSuccess: () => { void qc.invalidateQueries({ queryKey: ["learning-state", "day", day.id] }); }, onError: (e: Error) => notify.error("Couldn't save lesson progress", e.message) });
  const watched = !!learning.data?.completedAt;
  const quizPassed = day.is_release || (!!knowledge.data && (!knowledge.data.required || knowledge.data.passed));
  const submitted = state === "submitted" || state === "approved";
  const flow: { key: StepKey; title: string; done: boolean }[] = [
    { key: "watch", title: day.is_release ? "Prepare" : "Watch lesson", done: watched },
    ...(day.is_release ? [] : [{ key: "quiz" as StepKey, title: "Pass quiz", done: quizPassed }]),
    { key: "roleplay", title: day.is_release ? "Roleplay & submit for release" : "Roleplay & submit homework", done: submitted },
  ];
  const suggested = flow.find((f) => !f.done)?.key ?? "roleplay";
  const [picked, setPicked] = useState<StepKey | null>(null);
  const active = picked ?? suggested;
  return (
    <div className="space-y-4 text-[14px]">
      <DayStepLine flow={flow} active={active} onSelect={setPicked} />
      {active === "watch" && (
        <div className="space-y-4">
          {day.video_url ? (
            <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_260px]"><div className="min-w-0"><VantageMedia ref={player} url={day.video_url} kind="video" title={day.title} onTime={setCurrentMs} /></div><PersonalLessonNotes targetType="day" targetId={day.id} currentMs={currentMs} onSeek={ms => player.current?.seek(ms)} /></div>
          ) : <p className="text-muted-foreground">This lesson happens live during training. A replay will appear here.</p>}
          {day.objective && <div><div className="p-label mb-1">Objective</div>{day.objective}</div>}
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" disabled={watched} loading={complete.isPending} onClick={() => complete.mutate()}>{watched ? <Check size={14} /> : null}{watched ? "Lesson complete" : "Mark lesson complete"}</Button>
            {watched && <Button size="sm" variant="ghost" onClick={() => setPicked(day.is_release ? "roleplay" : "quiz")}>Next step <ChevronRight size={14} /></Button>}
          </div>
        </div>
      )}
      {active === "quiz" && !day.is_release && <DayKnowledgeCheck dayId={day.id} />}
      {active === "quiz" && isNeedsAnalysisDay(day) && <div className="space-y-3 border-t border-border pt-4"><div><h3 className="font-semibold">Needs Analysis scenario drill</h3><p className="text-sm text-muted-foreground">Answer every client first, then see your score with the correct answers and why. Practice as often as you like.</p></div><NeedsDrill /></div>}
      {active === "quiz" && !day.is_release && !isNeedsAnalysisDay(day) && <div className="space-y-3 border-t border-border pt-4"><div><h3 className="font-semibold">Mini Needs Analysis quiz</h3><p className="text-sm text-muted-foreground">5 random client scenarios. Answer them all, then see your score with the correct answers and why.</p></div><NeedsDrill mini /></div>}
      {active === "roleplay" && (
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">Every attempt records automatically. Submit an If Yes (has coverage) recording and an If No (no coverage) recording{day.is_release ? " for release review" : " for homework"}. You can practice as many times as you like.</p>
          {!practiceReady && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Lock size={14} /> {knowledge.error ? "Knowledge check unavailable. Retry before practicing." : knowledge.isLoading ? "Checking quiz progress…" : "Pass the quiz to unlock the roleplay."}</p>}
          {practiceReady && <VoicePractice dayId={day.id} isRelease={day.is_release} canSubmit={state !== "approved"} pending={pending} />}
          {day.checklist?.length > 0 && (
            <ul className="list-disc space-y-1 pl-5">{day.checklist.map((c) => <li key={c}>{c}</li>)}</ul>
          )}
          {latest?.feedback && (
            <div className="rounded-md border border-border p-3"><div className="p-label mb-1">Trainer feedback</div>{latest.feedback}</div>
          )}
          {pending.map((s, i) => <div key={s.id} className="space-y-3 rounded-md border border-border p-3"><p className="font-medium">{s.coverage === "with" ? "If Yes · Has coverage" : s.coverage === "without" ? "If No · No coverage" : `Version ${i + 1}`} · Awaiting trainer review</p>{s.note && <p className="text-muted-foreground">{s.note}</p>}{s.review_id && s.review && <CoachAnalysis reviewId={s.review_id} review={s.review} />}</div>)}
        </div>
      )}
    </div>
  );
}

/** Shows the automatic Call Coach analysis for a submitted homework recording and polls it to completion. */
function CoachAnalysis({ reviewId, review }: { reviewId: string; review: { status: string; overall: number | null } }) {
  const qc = useQueryClient();
  useReviewPolling(reviewId, review.status, () => qc.invalidateQueries({ queryKey: ["my-training"] }));
  if (review.status === "failed") {
    return <p className="text-[13px] text-muted-foreground">Call Coach couldn't analyze this recording — your trainer will still review it manually.</p>;
  }
  if (review.status !== "done") {
    return (
      <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
        <span className="h-3 w-3 animate-spin rounded-full border border-border border-t-primary" aria-hidden />
        Call Coach is analyzing your recording against the Gold Standard…
      </p>
    );
  }
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-md border border-border p-3 text-[13px]">
      <Badge tone={scoreTone(review.overall ?? 0, 100)}>Coach score {review.overall ?? "—"}/100</Badge>
      <Link to="/portal/coach/$id" params={{ id: reviewId }} className="text-primary underline">View full scorecard</Link>
    </div>
  );
}
