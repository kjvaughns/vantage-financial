import { getMe } from "@/lib/portal.functions";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { BookOpen, Check, ChevronRight, Copy, FileText, Lock, Play, Users } from "lucide-react";
import { PortalShell } from "@/components/vantage/portal-shell";
import { Badge, Button, EmptyState, Field, Input, PageBody, Panel, TextSkeleton, Textarea, btnClass, notify } from "@/components/portal/ui";
import { STATE_LABEL, STATE_TONE } from "@/components/vantage/training-panel";
import { getMyTraining, submitHomework, type TrainingDay } from "@/lib/training.functions";
import { isGoogleDriveRecordingLink } from "@/lib/training-homework";
import { VantageMedia, type VantageMediaHandle } from "@/components/media/VantageMedia";
import { PersonalLessonNotes } from "@/components/vantage/academy/personal-lesson-notes";
import { DayKnowledgeCheck } from "@/components/vantage/academy/day-knowledge-check";
import { getDayKnowledge, getLearningState, getTrainingHubContent, saveLearningProgress } from "@/lib/training-learning.functions";
import { NewContentBadge } from "@/components/vantage/new-content-badge";
import { PillarBars, ScoreRing, StatusBadge, SubmitCallForm, useReviewPolling } from "@/components/vantage/coach";
import { listMyReviews } from "@/lib/coach.functions";
import { PILLARS, scoreTone } from "@/lib/coach-scoring";
import { VoicePractice } from "@/components/vantage/academy/voice-practice";

/** Call Coach lives inside the Training Hub as its own tab. */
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

export const Route = createFileRoute("/_authenticated/portal/training")({
  validateSearch: (search: Record<string, unknown>) => ({ tab: ["coach", "start", "resources"].includes(String(search["tab"])) ? String(search["tab"]) : "days" }),
  head: () => ({
    meta: [{ title: "Training — Vantage Portal" }, { name: "description", content: "Complete Vantage's daily roleplay training and submit recording homework for review." }, { property: "og:title", content: "Training — Vantage Portal" }, { property: "og:description", content: "Daily roleplay training, recording homework and release call progress." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }],
  }),
  component: TrainingPage,
});

function TrainingPage() {
  const fetchFn = useServerFn(getMyTraining);
  const q = useQuery({ queryKey: ["my-training"], queryFn: () => fetchFn() });
  const [openId, setOpenId] = useState<string | null>(null);
  const { tab } = Route.useSearch();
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
        <section className="mb-5 border-b border-border pb-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="p-label text-primary">Vantage Financial</div>
              <h1 className="mt-1 text-[28px] font-semibold leading-tight">Sales Academy</h1>
              <div className="mt-2 flex flex-wrap gap-2"><Badge tone={q.data?.clearedAt ? "green" : "gold"}>{q.data?.clearedAt ? "Cleared to call" : q.data?.unlocked ? "In training" : "Getting started"}</Badge><span className="text-sm text-muted-foreground">{approvedCount} of {track.length} assignments approved</span></div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link to="/portal/practice" className={btnClass("primary", "sm")}><Play size={14} /> Practice now</Link>
              <Link to="/portal/profile" search={{ tab: "courses" }} className={btnClass("ghost", "sm")}>My progress</Link>
              {canReview && <Link to="/portal/admin/training" className={btnClass("secondary", "sm")}><Users size={14} /> Training Admin</Link>}
              {currentEntry && tab === "days" && <Button variant="primary" onClick={() => setOpenId(currentEntry.day.id)}><Play size={14} /> Continue training</Button>}
            </div>
          </div>
          <div className="mt-5 flex items-center gap-3"><progress className="h-2 w-full accent-primary" max={100} value={pct} aria-label="Training progress" /><span className="text-xs tabular-nums text-muted-foreground">{pct}%</span></div>
        </section>
        <nav className="mb-5 flex flex-wrap gap-2 border-b border-border pb-3" aria-label="Sales Academy sections">{[{ value: "start", label: "Getting Started" }, { value: "days", label: "Sales Training" }, { value: "resources", label: "Resources" }].map(t => <Link key={t.value} to="/portal/training" search={{ tab: t.value }} aria-current={tab === t.value ? "page" : undefined} className={btnClass(tab === t.value ? "primary" : "ghost", "sm")}>{t.label}</Link>)}</nav>
        {tab === "coach" ? (
          <div className="space-y-4"><Link to="/portal/training" search={{ tab: "resources" }} className={btnClass("ghost", "sm")}>← Resources</Link><CoachTab /></div>
        ) : tab === "start" ? (
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-3"><h2 className="text-lg font-semibold">Getting Started</h2><Badge>{preparationDone} of {content.data?.prerequisites.length ?? 0} lessons complete</Badge></div>
            {content.error ? <EmptyState title="Couldn't load preparation lessons" action={<Button onClick={() => content.refetch()}>Retry</Button>} /> : content.isLoading ? <TextSkeleton lines={4} /> : content.data?.course ? <div className="divide-y divide-border">{content.data.prerequisites.map((l, i) => <Link key={l.id} to="/portal/academy/courses/$slug" params={{ slug: content.data?.course?.slug ?? "vantage-onboarding-course" }} search={{ lesson: l.id }} className="flex items-center gap-3 py-4 text-sm hover:text-primary"><span className="text-xl tabular-nums text-primary">{l.completed ? <Check size={20} /> : String(i + 1).padStart(2, "0")}</span><span className="min-w-0 flex-1">{l.title}</span><Badge tone={l.completed ? "green" : "neutral"}>{l.completed ? "Complete" : "Watch lesson"}</Badge><ChevronRight size={16} /></Link>)}</div> : <EmptyState title="Preparation lessons aren't available yet" />}
            <div className="border-t border-border pt-4"><h3 className="mb-3 text-sm font-semibold">Preparation checklist</h3><ul className="space-y-2 text-sm text-muted-foreground"><li>Sales script and objection sheet ready</li><li>Quiet room and headset ready</li><li>Separate device ready for Voice Memos</li><li>Google Drive sharing ready for homework</li></ul><Link to="/portal/onboarding" className={btnClass("secondary", "sm")}>Open onboarding checklist</Link></div>
          </section>
        ) : tab === "resources" ? (
          <section className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Resources</h2><Link to="/portal/training" search={{ tab: "coach" }} className={btnClass("primary", "sm")}><BookOpen size={15} /> Call Coach</Link></div>
            {content.error ? <EmptyState title="Couldn't load resources" action={<Button onClick={() => content.refetch()}>Retry</Button>} /> : content.isLoading ? <TextSkeleton lines={5} /> : <>
              <div><h3 className="mb-2 text-sm font-semibold">Scripts & training material</h3><div className="divide-y divide-border">{content.data?.resources.filter(r => r.slug).map(r => <Link key={r.id} to="/portal/academy/library/$slug" params={{ slug: r.slug ?? "" }} className="flex items-center gap-3 py-3 text-sm hover:text-primary"><FileText size={17} className="shrink-0 text-primary" /><span className="min-w-0 flex-1">{r.title}</span><ChevronRight size={15} /></Link>)}</div></div>
              <div><h3 className="mb-2 text-sm font-semibold">Call Library</h3><div className="divide-y divide-border">{content.data?.recordings.filter(r => r.slug).map(r => <Link key={r.id} to="/portal/academy/presentations/$slug" params={{ slug: r.slug ?? "" }} className="flex items-center gap-3 py-3 text-sm hover:text-primary"><Play size={17} className="shrink-0 text-primary" /><span className="min-w-0 flex-1">{r.title}</span><span className="text-xs text-muted-foreground">{r.duration}</span><ChevronRight size={15} /></Link>)}</div></div>
            </>}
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
          <div className="space-y-3">
            {q.data?.clearedAt && (
              <Panel><div className="flex items-center gap-2 text-[14px]"><Badge tone="green">Cleared to call</Badge> You passed your release call. Get on the phones.</div></Panel>
            )}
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
  entry: { day: TrainingDay; state: keyof typeof STATE_LABEL; latest: any };
  open: boolean;
  onToggle: () => void;
}) {
  const { day, state, latest } = entry;
  const locked = state === "locked";
  return (
    <Panel
      title={
        <Button variant="ghost" type="button" onClick={locked ? undefined : onToggle} className="!h-auto !whitespace-normal text-left" disabled={locked}>
          {locked ? <Lock size={14} aria-hidden /> : state === "approved" ? <Check size={14} aria-hidden /> : null}
          <span>{day.day_label ? `${day.day_label} · ` : ""}{day.title}</span>
        </Button>
      }
      actions={<div className="flex items-center gap-2"><NewContentBadge createdAt={day.created_at} /><Badge tone={STATE_TONE[state]}>{STATE_LABEL[state]}</Badge></div>}
    >
      {locked ? (
        <p className="text-[13px] text-muted-foreground">Available after onboarding is complete.</p>
      ) : !open ? (
        <Button size="sm" variant="ghost" onClick={onToggle}>Open <ChevronRight size={14} /></Button>
      ) : (
        <DayBody day={day} state={state} latest={latest} />
      )}
    </Panel>
  );
}

function DayBody({ day, state, latest }: { day: TrainingDay; state: string; latest: any }) {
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
  const copy = async () => {
    await navigator.clipboard.writeText(day.prompt ?? "");
    notify.success("Prompt copied", "Open ChatGPT, turn on voice mode and paste it.");
  };
  return (
    <div className="space-y-4 text-[14px]">
      <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">01 / {day.is_release ? "Prepare for release" : "Lesson"}</h3>{learning.data?.completedAt && <Badge tone="green">Lesson complete</Badge>}</div>
      {day.video_url ? (
        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_260px]"><div className="min-w-0"><VantageMedia ref={player} url={day.video_url} kind="video" title={day.title} onTime={setCurrentMs} /></div><PersonalLessonNotes targetType="day" targetId={day.id} currentMs={currentMs} onSeek={ms => player.current?.seek(ms)} /></div>
      ) : null}
      {day.objective && <div><div className="p-label mb-1">Objective</div>{day.objective}</div>}
      {day.instructions && <div><div className="p-label mb-1">How to do it</div><p className="whitespace-pre-line">{day.instructions}</p></div>}
      <Button size="sm" disabled={!!learning.data?.completedAt} loading={complete.isPending} onClick={() => complete.mutate()}>{learning.data?.completedAt ? <Check size={14} /> : null}{learning.data?.completedAt ? "Lesson complete" : "Mark lesson complete"}</Button>
      {!day.is_release && <DayKnowledgeCheck dayId={day.id} />}
      <h3 className="border-t border-border pt-5 font-semibold">03 / Practice</h3>
      {!practiceReady && <p className="flex items-center gap-2 text-sm text-muted-foreground"><Lock size={14} /> {knowledge.error ? "Knowledge check unavailable. Retry before practicing." : knowledge.isLoading ? "Checking quiz progress…" : "Pass the knowledge check to continue."}</p>}
      {practiceReady && <VoicePractice dayId={day.id} isRelease={day.is_release} canSubmit={state !== "approved" && (state !== "submitted" || day.is_release)} />}
      {practiceReady && day.prompt && (
        <details>
          <summary className="cursor-pointer text-sm text-muted-foreground">Practice with ChatGPT instead</summary>
          <div className="mb-1 flex items-center justify-between">
            <span className="p-label">Roleplay prompt</span>
            <Button size="sm" variant="primary" onClick={copy}><Copy size={14} aria-hidden /> Copy prompt</Button>
          </div>
          <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-md border border-border bg-muted/40 p-3 text-[12.5px]">{day.prompt}</pre>
        </details>
      )}
      {day.checklist?.length > 0 && (
        <ul className="list-disc space-y-1 pl-5">{day.checklist.map((c) => <li key={c}>{c}</li>)}</ul>
      )}
      {latest?.feedback && (
        <div className="rounded-md border border-border p-3"><div className="p-label mb-1">Trainer feedback</div>{latest.feedback}</div>
      )}
      <h3 className="border-t border-border pt-5 font-semibold">04 / {day.is_release ? "Submit release call" : "Submit homework"}</h3>
      {state === "approved" ? null : state === "submitted" ? (
        <div className="space-y-3">
          <p className="text-muted-foreground">{day.is_release ? "Release call submitted — your trainer will review it. You can upload another attempt anytime." : "Submitted. Your trainer will review it soon."}</p>
          {latest?.review_id && latest?.review && <CoachAnalysis reviewId={latest.review_id} review={latest.review} />}
          {day.is_release && <SubmitForm day={day} />}
        </div>
      ) : (
        practiceReady ? <SubmitForm day={day} /> : <p className="text-sm text-muted-foreground">Homework submission opens after you pass the knowledge check.</p>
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

function SubmitForm({ day }: { day: TrainingDay }) {
  const qc = useQueryClient();
  const submitFn = useServerFn(submitHomework);
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");
  const m = useMutation({
    mutationFn: () => submitFn({ data: { dayId: day.id, linkUrl: link.trim() || null, note: note.trim() || null } }),
    onSuccess: () => {
      notify.success(day.is_release ? "Release call submitted" : "Homework submitted"); setLink(""); setNote("");
      qc.invalidateQueries({ queryKey: ["my-training"] });
    },
    onError: (e: Error) => notify.error("Couldn't submit", e.message),
  });

  return (
    <div className="space-y-3 rounded-md border border-border p-3">
      <div className="p-label">{day.is_release ? "Upload a release call attempt" : "Submit your homework"}</div>
      <ol className="list-decimal space-y-2 pl-5 text-[13px]">
        <li>{day.is_release ? "Run the full call from intro to close — you can attempt your release call anytime." : "Copy today's prompt into ChatGPT and start the roleplay in voice mode."}</li>
        <li>Use Voice Memos on a separate device to record the full roleplay. Make sure both your voice and ChatGPT's voice can be heard clearly.</li>
        <li>Upload the voice memo recording to Google Drive.</li>
        <li>In Google Drive, open Share, set General access to “Anyone with the link” and the role to “Viewer,” then copy the link.</li>
        <li>Paste that recording's shareable link below and submit it for today's review.</li>
      </ol>
      <Field label="Google Drive recording link" hint="Share the recording file, not a folder or ChatGPT conversation."><Input type="url" placeholder="https://drive.google.com/file/d/.../view" value={link} onChange={(e) => setLink(e.target.value)} /></Field>
      {link.trim() && !isGoogleDriveRecordingLink(link) && <p role="alert" className="text-[13px] text-destructive">Enter a Google Drive recording file's shareable link.</p>}
      <Field label="Note (optional)"><Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      <Button variant="primary" loading={m.isPending} disabled={!isGoogleDriveRecordingLink(link)} onClick={() => m.mutate()}>{day.is_release ? "Submit release call" : "Submit for review"}</Button>
    </div>
  );
}
