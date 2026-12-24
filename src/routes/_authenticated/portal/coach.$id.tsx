import { BackLink } from "@/components/portal/back-link";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { VantageMedia } from "@/components/media/VantageMedia";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, ChevronDown, RefreshCw } from "lucide-react";
import { PortalShell } from "@/components/vantage/portal-shell";
import { Badge, Button, EmptyState, PageBody, PageHeader, Panel, TextSkeleton, Textarea, notify } from "@/components/portal/ui";
import { CallFeedback, PillarBars, SaleBadge, ScoreNowButton, ScoreRing, StatusBadge, useReviewPolling } from "@/components/vantage/coach";
import { NOT_SCORED, PILLARS, scoreTone } from "@/lib/coach-scoring";
import type { ToneMoment } from "@/lib/tone-listening";
import { addReviewComment, getReview, reanalyzeReview, retryReview } from "@/lib/coach.functions";

export const Route = createFileRoute("/_authenticated/portal/coach/$id")({
  head: () => ({
    meta: [
      { title: "Call Scorecard — Vantage Call Coach" },
      { name: "description", content: "Pillar-by-pillar call scores, coaching and transcript." },
      { property: "og:title", content: "Call Scorecard — Vantage Call Coach" },
      { property: "og:description", content: "Pillar-by-pillar call scores and coaching." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ReviewPage,
});

const fmt = (ms: number) => {
  const t = Math.floor(ms / 1000);
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};

function ReviewPage() {
  const { id } = Route.useParams();
  const fn = useServerFn(getReview);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["coach-review", id], queryFn: () => fn({ data: { id } }) });
  const r = q.data?.review;
  useReviewPolling(id, r?.status, () => qc.invalidateQueries({ queryKey: ["coach-review", id] }));
  const retryFn = useServerFn(retryReview);
  const retry = useMutation({ mutationFn: () => retryFn({ data: { id } }), onSuccess: () => qc.invalidateQueries({ queryKey: ["coach-review", id] }) });
  const reanalyzeFn = useServerFn(reanalyzeReview);
  const reanalyze = useMutation({
    mutationFn: () => reanalyzeFn({ data: { id } }),
    onSuccess: () => { notify.success("Re-analyzing", "Scoring again against the current Gold Standard."); qc.invalidateQueries({ queryKey: ["coach-review", id] }); },
    onError: (e: Error) => notify.error("Couldn't re-analyze", e.message),
  });

  return (
    <PortalShell>
      <PageBody>
        <BackLink to="/portal/training" search={{ tab: "practice" }} className="mb-3 inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground"><ArrowLeft size={14} aria-hidden /> AI Sales Coach</BackLink>
        {q.isLoading ? <Panel><TextSkeleton lines={6} /></Panel> : q.error || !r ? (
          <Panel><EmptyState title="Couldn't load this call" description={(q.error as Error)?.message} /></Panel>
        ) : (
          <>
            <PageHeader title={r.title} description={`${r.agent_name} · ${r.call_type === "live" ? "Live call" : "Roleplay"} · ${new Date(r.created_at).toLocaleString()}`} actions={
              <div className="flex flex-wrap items-center justify-end gap-2">
                {r.status === "done" && (
                  <Button size="sm" variant="ghost" loading={reanalyze.isPending} onClick={() => reanalyze.mutate()} aria-label="Re-analyze this call">
                    <RefreshCw size={14} aria-hidden /> Re-analyze
                  </Button>
                )}
                <SaleBadge outcome={r.sale_outcome} />
                <StatusBadge status={r.status} />
              </div>
            } />
            {r.status === "failed" ? (
              <Panel>
                <EmptyState title="We couldn't score this call" description={r.error ?? "Something went wrong."} action={q.data!.isOwner ? <Button variant="primary" loading={retry.isPending} onClick={() => retry.mutate()}>Try again</Button> : undefined} />
              </Panel>
            ) : r.status === NOT_SCORED ? (
              <Panel>
                <EmptyState title="This call wasn't scored" description="Practice calls under 5 minutes are saved without a scorecard. If you want feedback on this one, score it now." action={<ScoreNowButton id={id} variant="primary" onStarted={() => qc.invalidateQueries({ queryKey: ["coach-review", id] })} />} />
              </Panel>
            ) : r.status !== "done" ? (
              <Panel>
                <div className="flex flex-col items-center gap-3 py-8 text-center">
                  <div className="h-10 w-10 animate-spin rounded-full border-2 border-border border-t-primary" aria-hidden />
                  <div className="text-[15px] font-medium">{r.status === "queued" || r.status === "transcribing" ? "Transcribing your call…" : "Scoring against the Gold Standard…"}</div>
                  <p className="max-w-md text-[13px] text-muted-foreground">This usually takes 2–5 minutes. You can leave this page — your scorecard will be saved.</p>
                </div>
              </Panel>
            ) : (
              <Scorecard review={r} audioUrl={q.data!.audioUrl} driveFileId={(q.data as any).driveFileId ?? null} />
            )}
            <Comments id={id} comments={q.data!.comments} />
          </>
        )}
      </PageBody>
    </PortalShell>
  );
}

function Scorecard({ review: r, audioUrl, driveFileId }: { review: any; audioUrl: string | null; driveFileId: string | null }) {
  const scores = r.pillar_scores ?? {};
  const segments: any[] = r.transcript?.segments ?? [];
  const sections: { pillar: string; start_ms: number }[] = r.transcript?.sections ?? [];
  const toneMoments: ToneMoment[] = Array.isArray(r.transcript?.tone?.moments) ? r.transcript.tone.moments : [];
  const [open, setOpen] = useState<string | null>(null);
  const driveUrl = driveFileId ? `https://drive.google.com/file/d/${driveFileId}/view` : null;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
        <Panel>
          <div className="flex flex-col items-center gap-4 text-center">
            <ScoreRing value={r.overall} size={128} />
            {r.summary && <CallFeedback summary={r.summary} />}
          </div>
        </Panel>
        <Panel title="Pillars"><PillarBars scores={scores} /></Panel>
      </div>
      <Panel title="Recording">
        <VantageMedia
          durationSeconds={r.duration_seconds ?? 0}
          directSrc={audioUrl}
          url={audioUrl ? null : driveUrl}
          kind="video"
          title={r.title}
          segments={segments}
          fallbackText={r.transcript_text}
          transcriptHeight={320}
        />
      </Panel>
      {Array.isArray(r.improvements) && r.improvements.length > 0 && (
        <Panel title="Top 3 fixes">
          <ol className="space-y-2">
            {r.improvements.map((t: string, i: number) => (
              <li key={i} className="flex gap-3 text-[14px]"><span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-primary/15 text-[12px] font-semibold text-primary">{i + 1}</span>{t}</li>
            ))}
          </ol>
        </Panel>
      )}
      <Panel title="Pillar breakdown" padded={false}>
        {PILLARS.map((p) => {
          const s = scores[p.key];
          if (!s) return null;
          const isOpen = open === p.key;
          return (
            <div key={p.key} className="border-b border-border last:border-0">
              <button type="button" onClick={() => setOpen(isOpen ? null : p.key)} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-muted/30" aria-expanded={isOpen}>
                {s.status === "not_attempted" || typeof s.score !== "number" ? <Badge tone="neutral">Not attempted</Badge> : <Badge tone={scoreTone(s.score)}>{s.score}/10{s.status === "partial" ? " · partial" : ""}</Badge>}
                <span className="flex-1 text-[14px] font-medium">{p.label}</span>
                <ChevronDown size={16} className={`transition ${isOpen ? "rotate-180" : ""}`} aria-hidden />
              </button>
              {isOpen && (
                <div className="space-y-3 px-4 pb-4 text-[13.5px]">
                  {s.status === "not_attempted" && <p className="text-muted-foreground">This section wasn't on the recording, so it isn't graded or counted in the overall score.</p>}
                  {s.went_well && <div><div className="p-label mb-1">What went well</div>{s.went_well}</div>}
                  {s.to_fix && <div><div className="p-label mb-1">What to fix</div>{s.to_fix}</div>}
                  {s.better_line && <div className="rounded-md border border-primary/30 bg-primary/5 p-3"><div className="p-label mb-1 text-primary">Say it like the script</div>“{s.better_line}”</div>}
                  {p.key === "tonality" && toneMoments.length > 0 && <ToneMoments moments={toneMoments} />}
                </div>
              )}
            </div>
          );
        })}
      </Panel>
    </div>
  );
}

function Comments({ id, comments }: { id: string; comments: any[] }) {
  const qc = useQueryClient();
  const fn = useServerFn(addReviewComment);
  const [body, setBody] = useState("");
  const m = useMutation({
    mutationFn: () => fn({ data: { id, body } }),
    onSuccess: () => { setBody(""); qc.invalidateQueries({ queryKey: ["coach-review", id] }); },
    onError: (e: Error) => notify.error("Couldn't comment", e.message),
  });
  return (
    <Panel title="Coaching notes" className="mt-4">
      <div className="space-y-3">
        {comments.map((c) => (
          <div key={c.id} className="rounded-md border border-border p-3 text-[13.5px]">
            <div className="mb-1 text-[12px] text-muted-foreground">{c.author_name} · {new Date(c.created_at).toLocaleString()}</div>
            <p className="whitespace-pre-line">{c.body}</p>
          </div>
        ))}
        <Textarea rows={2} placeholder="Leave a coaching note…" value={body} onChange={(e) => setBody(e.target.value)} />
        <Button size="sm" variant="primary" disabled={!body.trim()} loading={m.isPending} onClick={() => m.mutate()}>Post note</Button>
      </div>
    </Panel>
  );
}

const clock = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;

/** Moments the coach listened to in the Intro and Needs Analysis, with the tone that fit and the tone it heard. */
function ToneMoments({ moments }: { moments: ToneMoment[] }) {
  return (
    <div>
      <div className="p-label mb-2">What your voice sounded like</div>
      <ul className="space-y-2">
        {moments.map((m, i) => {
          const hit = m.heard === m.expected;
          return (
            <li key={i} className="rounded-md border border-border p-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[12px] tabular-nums text-muted-foreground">{clock(m.time_ms)}</span>
                <Badge tone={hit ? "green" : "amber"}>({m.expected})</Badge>
                {!hit && <span className="text-[12.5px] text-muted-foreground">you sounded {m.heard}</span>}
              </div>
              {m.line && <p className="mt-1.5 text-[13.5px]">“{m.line}”</p>}
              <p className="mt-1 text-[13.5px] text-muted-foreground">{m.note}</p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
