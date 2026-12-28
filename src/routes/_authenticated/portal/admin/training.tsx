import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PortalShell } from "@/components/vantage/portal-shell";
import { BookOpen, ClipboardCheck, ExternalLink, Loader2, Mic, Send } from "lucide-react";
import { VantageMedia } from "@/components/media/VantageMedia";
import { PillarBars, SaleBadge, ScoreRing, useReviewPolling } from "@/components/vantage/coach";
import { Badge, Button, Checkbox, EmptyState, Field, Input, PageBody, PageHeader, Panel, Tabs, TextSkeleton, Textarea, Toggle, btnClass, notify } from "@/components/portal/ui";
import { PILLARS, SCRIPT_SECTIONS, scoreTone, type PillarKey } from "@/lib/coach-scoring";
import { getAgentTrainingReview, listReleaseCourses, listReleaseRoster, listReviewAgents, overrideTraining, listTrainingDaysAdmin, listTrainingReview, reviewSubmission, saveTrainingDay, setCourseReleaseAccess, type ReleaseStatus, type TrainingDay } from "@/lib/training.functions";
import { RELEASE_LABEL, RELEASE_TONE, ReleaseControls } from "@/components/vantage/training-panel";
import { TrainingQuizEditor } from "@/components/vantage/academy/training-quiz-editor";
import { TrainingReferenceLinks } from "@/components/vantage/academy/training-reference-links";
import { getMe } from "@/lib/portal.functions";
import { homeworkModeLabel as modeOf } from "@/lib/training-homework";

export const Route = createFileRoute("/_authenticated/portal/admin/training")({
  head: () => ({
    meta: [{ title: "Training Admin — Vantage Portal" }, { name: "description", content: "Manage live lesson replays and quizzes, review selected recorded roleplay homework, and approve release evaluations." }, { property: "og:title", content: "Training Admin — Vantage Portal" }, { property: "og:description", content: "Live lessons, quizzes, selected homework recordings, trainer feedback and release evaluations." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }],
  }),
  component: AdminTrainingPage,
});


type View = "agents" | "roster" | "cleared" | "content" | "release";

function AdminTrainingPage() {
  const [view, setView] = useState<View>("agents");
  const agentsFn = useServerFn(listReviewAgents);
  const agentsQ = useQuery({ queryKey: ["training-review", "agents"], queryFn: () => agentsFn(), refetchInterval: 30000 });
  const total = (agentsQ.data?.agents ?? []).reduce((n, a) => n + a.waiting + a.release, 0);
  return (
    <PortalShell>
      <PageBody>
        <PageHeader title="Training Admin" description="Review up to two homework versions per trainee, then approve a recording or send it back with feedback." actions={<Link to="/portal/training" search={{ tab: "days" }} className={btnClass("secondary", "sm")}><ExternalLink size={14} /> Training Hub</Link>} />
        <Tabs
          value={view}
          onChange={setView}
          tabs={[
            { value: "agents", label: `Review queue${total ? ` (${total})` : ""}` },
            { value: "roster", label: "Release agents" },
            { value: "cleared", label: "Cleared to call" },
            { value: "content", label: "Lessons & quizzes" },
            { value: "release", label: "Release settings" },
          ]}
        />
        <div className="mt-4">{view === "roster" ? <ReleaseRoster /> : view === "release" ? <ReleaseSettings /> : view === "content" ? <ContentEditor /> : view === "cleared" ? <ClearedList /> : agentsQ.error ? <EmptyState title="Couldn't load trainees" action={<Button onClick={() => agentsQ.refetch()}>Retry</Button>} /> : <AgentReview agents={agentsQ.data?.agents ?? []} loading={agentsQ.isLoading} />}</div>
      </PageBody>
    </PortalShell>
  );
}

function ReleaseRoster() {
  const qc = useQueryClient();
  const listFn = useServerFn(listReleaseRoster);
  const setFn = useServerFn(overrideTraining);
  const q = useQuery({ queryKey: ["training-review", "roster"], queryFn: () => listFn() });
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "none" | ReleaseStatus>("all");
  const [open, setOpen] = useState<string | null>(null);
  const [pending, setPending] = useState<ReleaseStatus | "reset" | null>(null);
  const m = useMutation({
    mutationFn: (v: { applicantId: string; decision: ReleaseStatus | "reset"; conditions?: string; feedback?: string }) =>
      setFn({ data: v.decision === "reset" ? { applicantId: v.applicantId, action: "reset_release" } : { applicantId: v.applicantId, action: "release", releaseDecision: v.decision, conditions: v.conditions || null, feedback: v.feedback || null } }),
    onMutate: (v) => setPending(v.decision),
    onSettled: () => setPending(null),
    onSuccess: (_r, v) => {
      notify.success(v.decision === "reset" ? "Set back to not released" : `${RELEASE_LABEL[v.decision]} saved`);
      setOpen(null);
      qc.invalidateQueries({ queryKey: ["training-review"] });
      qc.invalidateQueries({ queryKey: ["applicant-training"] });
    },
    onError: (e: any) => notify.error(e?.message ?? "Couldn't update release"),
  });
  if (q.isLoading) return <Panel><TextSkeleton lines={6} /></Panel>;
  if (q.error) return <EmptyState title="Couldn't load agents" action={<Button onClick={() => q.refetch()}>Retry</Button>} />;
  const term = search.trim().toLowerCase();
  const rows = (q.data?.rows ?? []).filter((r) => (filter === "all" || (filter === "none" ? !r.status : r.status === filter)) && (!term || r.name.toLowerCase().includes(term) || (r.email ?? "").toLowerCase().includes(term)));
  return (
    <Panel>
      <div className="mb-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_200px]">
        <Input placeholder="Search agents by name or email" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search agents" />
        <select aria-label="Release status filter" className="h-9 rounded-md border border-border bg-background px-2 text-[14px]" value={filter} onChange={(e) => setFilter(e.target.value as any)}>
          <option value="all">All statuses</option>
          <option value="none">Not released</option>
          {(Object.keys(RELEASE_LABEL) as ReleaseStatus[]).map((k) => <option key={k} value={k}>{RELEASE_LABEL[k]}</option>)}
        </select>
      </div>
      {!rows.length ? <EmptyState title="No agents match" /> : (
        <ul className="divide-y divide-border">
          {rows.map((r) => (
            <li key={r.id} className="py-2.5">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                <div className="min-w-0">
                  <Link to="/portal/applicants/$applicantId" params={{ applicantId: r.id }} className="block truncate text-[14px] font-medium hover:underline">{r.name}</Link>
                  <p className="truncate text-[12.5px] text-muted-foreground">{r.email}{r.decided_at ? ` · ${new Date(r.decided_at).toLocaleDateString()}` : ""}</p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Badge tone={r.status ? RELEASE_TONE[r.status] : "neutral"}>{r.status ? RELEASE_LABEL[r.status] : "Not released"}</Badge>
                  <Button size="sm" variant={open === r.id ? "primary" : "secondary"} onClick={() => setOpen(open === r.id ? null : r.id)}>Set status</Button>
                </div>
              </div>
              {open === r.id && (
                <div className="mt-3 space-y-3 rounded-md border border-border p-3">
                  {r.status === "conditional" && r.conditions && <p className="text-[12.5px] text-muted-foreground">Current conditions: {r.conditions}</p>}
                  <ReleaseControls pending={pending && pending !== "reset" ? pending : null} onDecide={(decision, conditions, feedback) => m.mutate({ applicantId: r.id, decision, conditions, feedback })} />
                  {r.status && <Button size="sm" variant="ghost" className="w-full" loading={pending === "reset"} disabled={!!pending} onClick={() => m.mutate({ applicantId: r.id, decision: "reset" })}>Reset to not released (no email)</Button>}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function ClearedList() {
  const listFn = useServerFn(listTrainingReview);
  const q = useQuery({ queryKey: ["training-review", "cleared"], queryFn: () => listFn({ data: { filter: "cleared" } }) });
  if (q.isLoading) return <Panel><TextSkeleton lines={4} /></Panel>;
  if (q.error) return <EmptyState title="Couldn't load cleared trainees" action={<Button onClick={() => q.refetch()}>Retry</Button>} />;
  const rows = (q.data?.cleared ?? []) as any[];
  if (!rows.length) return <Panel><EmptyState title="Nobody cleared yet" /></Panel>;
  return (
    <Panel>
      <ul className="divide-y divide-border">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center justify-between py-2 text-[14px]">
            <Link to="/portal/applicants/$applicantId" params={{ applicantId: r.id }} className="hover:underline">{r.first_name} {r.last_name}</Link>
            <Badge tone="green">{new Date(r.cleared_to_call_at).toLocaleDateString()}</Badge>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

type Agent = { profile_id: string; name: string; waiting: number; release: number; attempts: number; approved: number; oldest: string; last: string };

function AgentReview({ agents, loading }: { agents: Agent[]; loading: boolean }) {
  const [picked, setPicked] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  if (loading) return <Panel><TextSkeleton lines={4} /></Panel>;
  if (picked) {
    const i = agents.findIndex((a) => a.profile_id === picked);
    const next = agents.slice(i + 1).find((a) => a.waiting + a.release > 0) ?? agents.find((a) => a.profile_id !== picked && a.waiting + a.release > 0);
    return (
      <div className="space-y-3">
        <Button variant="ghost" onClick={() => setPicked(null)}>← All trainees</Button>
        <AgentPanel key={picked} profileId={picked} onDoneAll={() => setPicked(next?.profile_id ?? null)} />
      </div>
    );
  }
  const list = agents.filter((a) => a.name.toLowerCase().includes(search.trim().toLowerCase()));
  return (
    <Panel padded={false}>
      <div className="border-b border-border p-3">
        <Input placeholder="Search trainees" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search trainees" />
      </div>
      {!list.length ? (
        <p className="p-4 text-[13px] text-muted-foreground">{agents.length ? "No trainees match." : "No trainees have submitted anything yet."}</p>
      ) : (
        <ul>
          {list.map((a) => {
            const waiting = a.waiting + a.release;
            return (
              <li key={a.profile_id}>
                <Button variant="ghost" type="button" onClick={() => setPicked(a.profile_id)} className="!h-auto !justify-start !rounded-none !whitespace-normal w-full gap-3 border-b border-border px-4 py-3 text-left last:border-0">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14.5px] font-medium">{a.name}</div>
                    <div className="text-[12.5px] text-muted-foreground">{a.attempts} homework submission{a.attempts === 1 ? "" : "s"} · {a.approved} approved · last {ago(a.last)}</div>
                  </div>
                  {a.release > 0 && <Badge tone="gold">Release call</Badge>}
                  {waiting > 0 ? <Badge tone="amber">{waiting} to review</Badge> : <Badge tone="neutral">Up to date</Badge>}
                  <span className="text-muted-foreground" aria-hidden>›</span>
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

const STATE_STYLE: Record<string, { label: string; tone: "green" | "amber" | "red" | "neutral" | "gold" }> = {
  approved: { label: "Approved", tone: "green" },
  submitted: { label: "Homework submitted", tone: "amber" },
  redo: { label: "Sent back", tone: "red" },
  open: { label: "Not started", tone: "neutral" },
  locked: { label: "Locked", tone: "neutral" },
};

function AgentPanel({ profileId, onDoneAll }: { profileId: string; onDoneAll: () => void }) {
  const fn = useServerFn(getAgentTrainingReview);
  const q = useQuery({
    queryKey: ["training-review", "agent", profileId],
    queryFn: () => fn({ data: { profileId } }),
    refetchInterval: (query) => ((query.state.data?.days ?? []).some((d: any) => d.attempts.some((s: any) => s.call_review && !["done", "failed"].includes(s.call_review.status))) ? 5000 : false),
  });
  const firstWaiting = q.data?.days.find((d) => d.state === "submitted")?.day.id ?? null;
  const [dayId, setDayId] = useState<string | null>(null);
  const active = q.data?.days.find((d) => d.day.id === (dayId ?? firstWaiting)) ?? q.data?.days.find((d) => d.attempts.length) ?? q.data?.days[0];
  if (q.isLoading) return <Panel><TextSkeleton lines={6} /></Panel>;
  if (q.error || !q.data) return <Panel><EmptyState title="Couldn't load this agent" description={(q.error as Error)?.message} /></Panel>;
  const waitingCount = q.data.days.reduce((n, d) => n + d.attempts.filter((s: any) => s.status === "submitted").length, 0);
  const afterReview = async () => {
    const r = await q.refetch();
    const next = r.data?.days.find((d) => d.state === "submitted" || d.attempts.some((s: any) => s.status === "submitted"));
    if (next) setDayId(next.day.id);
    else onDoneAll();
  };
  return (
    <div className="space-y-4">
      {q.data.days.flatMap((d) => d.attempts).filter((s: any) => s.call_review && !["done", "failed"].includes(s.call_review.status)).map((s: any) => (
        <PendingReview key={s.call_review.id} review={s.call_review} onChange={() => { void q.refetch(); }} />
      ))}
      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="text-[16px] font-semibold">
              {q.data.applicantId ? <Link to="/portal/applicants/$applicantId" params={{ applicantId: q.data.applicantId }} className="hover:underline">{q.data.name}</Link> : q.data.name}
            </div>
            <div className="text-[12.5px] text-muted-foreground">{q.data.clearedAt ? "Cleared to call" : `${waitingCount} waiting on review`}</div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {q.data.days.map((d) => {
            const st = STATE_STYLE[d.state] ?? STATE_STYLE.open;
            const on = active?.day.id === d.day.id;
            return (
              <Button key={d.day.id} variant="ghost" type="button" onClick={() => setDayId(d.day.id)} className={`!h-auto !whitespace-normal min-w-[96px] flex-col items-start border px-3 py-2 text-left text-[12.5px] ${on ? "border-primary bg-primary/10" : "border-border"}`}>
                <span className="font-medium">{d.day.is_release ? `${d.day.day_label ?? "Thursday"} · Release` : d.day.day_label ?? d.day.title}</span>
                <Badge tone={st.tone}>{st.label}{d.attempts.length > 1 ? ` · ${d.attempts.length}` : ""}</Badge>
              </Button>
            );
          })}
        </div>
      </Panel>
      {active && !active.day.is_release && <Panel title="Quiz results"><ul className="space-y-2 text-sm">{q.data.quizAttempts.filter(attempt => attempt.day_id === active.day.id).map(attempt => <li key={attempt.id} className="flex flex-wrap items-center justify-between gap-2"><span>{new Date(attempt.created_at).toLocaleString()}</span><Badge tone={attempt.passed ? "green" : "amber"}>{attempt.score}% · {attempt.passed ? "Passed" : "Not passed"}</Badge></li>)}</ul>{!q.data.quizAttempts.some(attempt => attempt.day_id === active.day.id) && <p className="text-sm text-muted-foreground">No quiz attempts for this day.</p>}</Panel>}
      {active && <DayAttempts key={active.day.id} entry={active} onReviewed={afterReview} />}
    </div>
  );
}

function PendingReview({ review, onChange }: { review: { id: string; status: string }; onChange: () => void }) {
  useReviewPolling(review.id, review.status, onChange);
  return null;
}

function DayAttempts({ entry, onReviewed }: { entry: any; onReviewed: () => void }) {
  const attempts: any[] = entry.attempts;
  if (!attempts.length) return <Panel><EmptyState title="Nothing submitted for this day yet" /></Panel>;
  const pending = attempts.filter((s) => s.status === "submitted");
  const history = attempts.filter((s) => s.status !== "submitted");
  return (
    <div className="space-y-4">
      {pending.map((s, i) => <ReviewCard key={s.id} s={s} day={entry.day} attemptNo={attempts.length - attempts.indexOf(s)} onReviewed={onReviewed} highlight={i === 0} />)}
      {history.length > 0 && (
        <Panel title="Reviewed homework">
          <div className="grid gap-3 md:grid-cols-2">
            {history.map((s) => {
              const cr = s.call_review;
              return (
                <div key={s.id} className="space-y-2 rounded-md border border-border p-3 text-[13px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-medium">Submission #{attempts.length - attempts.indexOf(s)}{modeOf(s.difficulty) ? <span className="text-muted-foreground"> · {modeOf(s.difficulty)} mode</span> : null}</span>
                    <div className="flex items-center gap-2">
                      <SaleBadge outcome={cr?.sale_outcome} />
                      {cr?.status === "done" && <Badge tone={scoreTone(cr.overall ?? 0, 100)}>{cr.overall}/100</Badge>}
                      <Badge tone={s.status === "approved" ? "green" : s.status === "replaced" ? "neutral" : "red"}>{s.status === "approved" ? "Approved" : s.status === "replaced" ? "Replaced" : "Sent back"}</Badge>
                    </div>
                  </div>
                  <div className="text-[12px] text-muted-foreground">{new Date(s.created_at).toLocaleString()}</div>
                  <TrainingRecording submission={s} />
                  {s.feedback && <p className="whitespace-pre-line">“{s.feedback}”</p>}
                  {cr && <Link to="/portal/coach/$id" params={{ id: cr.id }} className="text-primary underline">Scorecard</Link>}
                </div>
              );
            })}
          </div>
        </Panel>
      )}
    </div>
  );
}

const CHIPS = ["Great intro", "Slow down", "Dig deeper on needs analysis", "Follow the script", "Missed the close", "More confident tone"];

function TrainingRecording({ submission: s }: { submission: any }) {
  const cr = s.call_review;
  const directSrc = cr?.audioUrl ?? s.file_url ?? null;
  const url = s.link_url ?? (s.drive_file_id ? `https://drive.google.com/file/d/${s.drive_file_id}/view` : null);
  if (!directSrc && !url) return <p className="text-[13px] text-muted-foreground">No recording attached.</p>;
  const segments = Array.isArray(cr?.transcript) ? cr.transcript : cr?.transcript?.segments ?? [];
  const hasTranscript = segments.length > 0 || !!cr?.transcript_text;
  return (
    <div className="min-w-0 space-y-2">
      <VantageMedia
        durationSeconds={s.duration_seconds ?? 0}
        kind="video"
        directSrc={directSrc}
        url={directSrc ? null : url}
        title="Training recording"
        segments={segments}
        fallbackText={cr?.transcript_text}
        transcriptHeight={320}
      />
      {!hasTranscript && <p className="text-[13px] text-muted-foreground">{cr && !["done", "failed"].includes(cr.status) ? "Transcript is being prepared…" : "No transcript available for this recording yet."}</p>}
    </div>
  );
}

function ago(iso: string) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 60) return `${Math.max(m, 1)}m ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
}

function ReviewCard({ s, day, attemptNo, onReviewed, highlight }: { s: any; day: any; attemptNo: number; onReviewed: () => void; highlight: boolean }) {
  const qc = useQueryClient();
  const reviewFn = useServerFn(reviewSubmission);
  const [feedback, setFeedback] = useState("");
  const isRelease = !!day?.is_release;
  const mode = modeOf(s.difficulty);
  const cr = s.call_review;
  const m = useMutation({
    mutationFn: (v: { decision: "approve" | "redo" | ReleaseStatus; conditions?: string }) => reviewFn({ data: { id: s.id, decision: v.decision, feedback: feedback.trim() || null, conditions: v.conditions?.trim() || null } }),
    onSuccess: (_r, v) => {
      notify.success(isRelease ? `${RELEASE_LABEL[v.decision as ReleaseStatus]} saved — agent emailed` : v.decision === "approve" ? "Approved" : "Sent back with feedback");
      qc.invalidateQueries({ queryKey: ["training-review", "agents"] });
      onReviewed();
    },
    onError: (e: Error) => notify.error("Couldn't save review", e.message),
  });
  const addChip = (c: string) => setFeedback((f) => (f.includes(c) ? f : f ? `${f.trim()}\n• ${c}` : `• ${c}`));
  return (
    <Panel
      title={<span>{isRelease ? `${day?.day_label ?? "Thursday"} · Release evaluation` : `${day?.day_label ? `${day.day_label} · ` : ""}${day?.title ?? ""}`}<span className="text-muted-foreground"> · Submission #{attemptNo}{s.coverage === "with" ? " · If Yes (has coverage)" : s.coverage === "without" ? " · If No (no coverage)" : ""}{mode ? ` · ${mode} mode` : ""}</span></span>}
      actions={<span className="text-[12px] text-muted-foreground">{highlight ? <Badge tone="amber">Up next</Badge> : null} {ago(s.created_at)}</span>}
    >
      <div className="space-y-4 text-[14px]">
        <div className="grid gap-4 md:grid-cols-[1fr_1.2fr]">
          <div className="space-y-3">
            <TrainingRecording submission={s} />
            {s.note && <p className="text-[13px] text-muted-foreground">Agent note: {s.note}</p>}
          </div>
          <div>
            {!cr ? (
              <p className="text-[13px] text-muted-foreground">No AI score for this submission.</p>
            ) : cr.status === "failed" ? (
              <p className="text-[13px] text-muted-foreground">AI analysis couldn't finish. Review the recording directly or open the scorecard to retry.</p>
            ) : cr.status !== "done" ? (
              <p className="flex items-center gap-2 text-[13px] text-muted-foreground"><Loader2 size={14} className="animate-spin" /> Analyzing the call…</p>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-4">
                  <ScoreRing value={cr.overall} size={72} />
                  <SaleBadge outcome={cr.sale_outcome} />
                  <Link to="/portal/coach/$id" params={{ id: cr.id }} className="text-[13px] text-primary underline">Full scorecard</Link>
                </div>
                <PillarBars scores={cr.pillar_scores ?? {}} />
                {Array.isArray(cr.improvements) && cr.improvements.length > 0 && (
                  <ol className="list-decimal space-y-1 pl-5 text-[13px]">{cr.improvements.slice(0, 3).map((t: string, i: number) => <li key={i}>{t}</li>)}</ol>
                )}
              </div>
            )}
          </div>
        </div>
        <div>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {CHIPS.map((c) => (
              <Button key={c} variant="outline" size="sm" type="button" onClick={() => addChip(c)} className="!h-auto !whitespace-normal px-2.5 py-1 text-[12px]">+ {c}</Button>
            ))}
          </div>
          <Textarea rows={3} placeholder="Feedback for the agent (required to send back)" value={feedback} onChange={(e) => setFeedback(e.target.value)} />
        </div>
        {isRelease ? (
          <ReleaseControls feedback={feedback} pending={m.isPending ? (m.variables?.decision as ReleaseStatus) : null} onDecide={(decision, conditions) => m.mutate({ decision, conditions })} />
        ) : (
          <div className="flex gap-2">
            <Button variant="primary" className="flex-1" loading={m.isPending && m.variables?.decision === "approve"} disabled={m.isPending} onClick={() => m.mutate({ decision: "approve" })}>Approve</Button>
            <Button variant="secondary" className="flex-1" loading={m.isPending && m.variables?.decision === "redo"} disabled={m.isPending || !feedback.trim()} onClick={() => m.mutate({ decision: "redo" })}>Send back</Button>
          </div>
        )}
      </div>
    </Panel>
  );
}

const ACCESS_LABEL = { none: "Always open", any: "Unlocks on full or conditional release", full: "Unlocks on full release only" } as const;

function ReleaseSettings() {
  const qc = useQueryClient();
  const listFn = useServerFn(listReleaseCourses);
  const setFn = useServerFn(setCourseReleaseAccess);
  const q = useQuery({ queryKey: ["release-courses"], queryFn: () => listFn() });
  const m = useMutation({
    mutationFn: (v: { id: string; access: "none" | "full" | "any" }) => setFn({ data: v }),
    onSuccess: () => { notify.success("Release setting saved"); qc.invalidateQueries({ queryKey: ["release-courses"] }); },
    onError: (e: Error) => notify.error("Couldn't save", e.message),
  });
  if (q.isLoading) return <Panel><TextSkeleton lines={4} /></Panel>;
  if (q.error) return <Panel><EmptyState title="You can't edit release settings" description={(q.error as Error).message} /></Panel>;
  return (
    <Panel title="Courses unlocked by release" description="Choose which Academy courses stay locked until you release an agent. Full and conditional release clear the agent to call; Try again reopens the release call; Failed closes it.">
      <ul className="divide-y divide-border">
        {(q.data ?? []).map((c) => (
          <li key={c.id} className="grid grid-cols-1 gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
            <div className="min-w-0"><div className="truncate text-[14px] font-medium">{c.title}</div>{c.status !== "published" && <span className="text-[12px] text-muted-foreground">Draft</span>}</div>
            <select aria-label={`Release access for ${c.title}`} className="h-9 rounded-md border border-border bg-transparent px-2 text-[13px]" value={c.release_access} disabled={m.isPending} onChange={(e) => m.mutate({ id: c.id, access: e.target.value as "none" | "full" | "any" })}>
              {(Object.keys(ACCESS_LABEL) as (keyof typeof ACCESS_LABEL)[]).map((k) => <option key={k} value={k}>{ACCESS_LABEL[k]}</option>)}
            </select>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function ContentEditor() {
  const meFn = useServerFn(getMe);
  const me = useQuery({ queryKey: ["me"], queryFn: () => meFn() });
  const listFn = useServerFn(listTrainingDaysAdmin);
  const q = useQuery({ queryKey: ["training-days-admin"], queryFn: () => listFn() });
  const [adding, setAdding] = useState(false);
  if (q.isLoading) return <Panel><TextSkeleton lines={4} /></Panel>;
  if (q.error) return <Panel><EmptyState title="You can't edit training content" description={(q.error as Error).message} /></Panel>;
  const days = q.data ?? [];
  return (
    <div className="space-y-3">
      <section className="space-y-4 border-b border-border pb-5">
        <h2 className="text-lg font-semibold">Getting Started</h2>
        <TrainingReferenceLinks canEdit={(me.data?.roles ?? []).some((role: string) => ["admin", "super_admin"].includes(role))} />
        <Link to="/portal/training" search={{ tab: "start" }} className={btnClass("ghost", "sm")}>Open Getting Started <ExternalLink size={14} /></Link>
      </section>
      <h2 className="pt-2 text-lg font-semibold">Sales Training</h2>
      {days.map((d) => <DayEditor key={d.id} day={d} />)}
      {adding ? (
        <DayEditor day={{ title: "", position: (days.at(-1)?.position ?? 0) + 1, checklist: [], is_release: false, is_published: false } as any} onDone={() => setAdding(false)} />
      ) : (
        <Button variant="secondary" onClick={() => setAdding(true)}>Add a training day</Button>
      )}
    </div>
  );
}

function DayEditor({ day, onDone }: { day: Partial<TrainingDay>; onDone?: () => void }) {
  const qc = useQueryClient();
  const saveFn = useServerFn(saveTrainingDay);
  const [f, setF] = useState({
    title: day.title ?? "",
    day_label: day.day_label ?? "",
    position: day.position ?? 0,
    video_url: day.video_url ?? "",
    objective: day.objective ?? "",
    prompt: day.prompt ?? "",
    instructions: day.instructions ?? "",
    checklist: (day.checklist ?? []).join("\n"),
    is_release: day.is_release ?? false,
    is_published: day.is_published ?? true,
    expected_sections: (day.expected_sections ?? []) as string[],
  });
  const set = (k: keyof typeof f, v: any) => setF((p) => ({ ...p, [k]: v }));
  const m = useMutation({
    mutationFn: () =>
      saveFn({
        data: {
          id: day.id,
          ...f,
          position: Number(f.position) || 0,
          day_label: f.day_label || null,
          video_url: f.video_url || null,
          objective: f.objective || null,
          prompt: f.prompt || null,
          instructions: f.instructions || null,
          checklist: f.checklist.split("\n").map((s) => s.trim()).filter(Boolean),
          expected_sections: f.expected_sections.length ? SCRIPT_SECTIONS.filter((k) => f.expected_sections.includes(k)) : null,
        },
      }),
    onSuccess: () => {
      notify.success("Training day saved");
      qc.invalidateQueries({ queryKey: ["training-days-admin"] });
      qc.invalidateQueries({ queryKey: ["my-training"] });
      onDone?.();
    },
    onError: (e: Error) => notify.error("Couldn't save", e.message),
  });
  return (
    <Panel
      title={`${f.day_label ? `${f.day_label} · ` : ""}${f.title || "New training day"}`}
      actions={<div className="flex items-center gap-2">{f.is_release && <Badge tone="gold">Release</Badge>}{!f.is_published && <Badge>Hidden</Badge>}</div>}
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <h3 className="flex items-center gap-2 text-sm font-semibold sm:col-span-2"><BookOpen size={16} /> 01 / Live lesson & replay</h3>
        <Field label="Title"><Input value={f.title} onChange={(e) => set("title", e.target.value)} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Day label"><Input value={f.day_label} placeholder="Monday" onChange={(e) => set("day_label", e.target.value)} /></Field>
          <Field label="Order"><Input type="number" value={f.position} onChange={(e) => set("position", e.target.value)} /></Field>
        </div>
        <Field label="Lesson replay link" hint="Recording of the live lesson, available for optional rewatching." className="sm:col-span-2"><Input type="url" value={f.video_url} onChange={(e) => set("video_url", e.target.value)} placeholder="https://" /></Field>
        <Field label="Training objective" className="sm:col-span-2"><Textarea rows={2} value={f.objective} onChange={(e) => set("objective", e.target.value)} /></Field>
        <Field label="Homework review checklist (one item per line)" className="sm:col-span-2"><Textarea rows={3} value={f.checklist} onChange={(e) => set("checklist", e.target.value)} /></Field>
        <fieldset className="sm:col-span-2">
          <legend className="text-[13px] font-medium">Call sections this day's homework covers</legend>
          <p className="mb-2 text-[12px] text-muted-foreground">Call Coach only expects the sections you tick. Leave them all unticked for a full call.</p>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {PILLARS.filter((p) => SCRIPT_SECTIONS.includes(p.key)).map((p) => (
              <Checkbox key={p.key} label={p.label} checked={f.expected_sections.includes(p.key)} onChange={(v) => set("expected_sections", v ? [...f.expected_sections, p.key] : f.expected_sections.filter((k) => k !== p.key))} />
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap gap-6 sm:col-span-2">
          <Toggle checked={f.is_published} onChange={(v: boolean) => set("is_published", v)} label="Visible to agents" />
          <Toggle checked={f.is_release} onChange={(v: boolean) => set("is_release", v)} label="Release evaluation" />
        </div>
      </div>
      <div className="mt-3 flex gap-2">
        <Button variant="primary" loading={m.isPending} disabled={!f.title.trim()} onClick={() => m.mutate()}>Save</Button>
        {onDone && <Button variant="ghost" onClick={onDone}>Cancel</Button>}
      </div>
      <div className="mt-5 space-y-4 border-t border-border pt-4">
        {!f.is_release && <div><h3 className="mb-2 flex items-center gap-2 text-sm font-semibold"><ClipboardCheck size={16} /> 02 / Quiz</h3>{day.id ? <details><summary className="cursor-pointer text-sm font-medium text-primary">Edit quiz questions</summary><TrainingQuizEditor dayId={day.id} /></details> : <p className="text-sm text-muted-foreground">Save the lesson before adding quiz questions.</p>}</div>}
        <div><h3 className="mb-1 flex items-center gap-2 text-sm font-semibold"><Mic size={16} /> 03 / Recorded roleplay</h3><p className="text-sm text-muted-foreground">{f.is_release ? "Practice the full presentation and objections for release evaluation." : "After passing the quiz, trainees practice with the Vantage AI Sales Coach."} Every attempt records automatically; trainees can review and retry.</p></div>
        <div><h3 className="mb-1 flex items-center gap-2 text-sm font-semibold"><Send size={16} /> 04 / Homework review</h3><p className="text-sm text-muted-foreground">Trainees can submit two recordings: Intermediate for Monday and Tuesday; Advanced for Wednesday and Thursday’s release call. Submit If Yes (the client has coverage) and If No (the client has no coverage). Both versions appear in the review queue with their own scorecards. They can replace either waiting version before review. Unsubmitted attempts remain practice history.</p></div>
      </div>
      <details className="mt-5 border-t border-border pt-3"><summary className="cursor-pointer text-xs text-muted-foreground">Archived instructions</summary><div className="mt-3 space-y-3"><Field label="Previous roleplay prompt"><Textarea rows={4} value={f.prompt} readOnly /></Field><Field label="Previous instructions"><Textarea rows={3} value={f.instructions} readOnly /></Field></div></details>
    </Panel>
  );
}
