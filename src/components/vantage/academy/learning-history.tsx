import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Play, Star } from "lucide-react";
import { getLearningHistory } from "@/lib/learning-profile.functions";
import { Badge, Button, EmptyState, TextSkeleton, btnClass } from "@/components/portal/ui";
import { VantageMedia } from "@/components/media/VantageMedia";
import { STATUS_LABEL, SaleBadge, ScoreNowButton, useReviewPolling } from "@/components/vantage/coach";
import { NOT_SCORED } from "@/lib/coach-scoring";

function Poll({ id, status, refresh }: { id: string; status: string; refresh: () => void }) {
  useReviewPolling(id, status, refresh);
  return null;
}

export function LearningHistory({ kind, profileId }: { kind: "homework" | "quizzes" | "calls"; profileId?: string }) {
  const [page, setPage] = useState(0);
  const [recordingId, setRecordingId] = useState<string | null>(null);
  const fn = useServerFn(getLearningHistory);
  const q = useQuery({ queryKey: ["learning-history", profileId ?? "me", kind, page], queryFn: () => fn({ data: { kind, page, ...(profileId ? { profileId } : {}) } }) });
  const data = q.data;
  if (q.error) return <EmptyState title="Couldn't load your history" action={<Button onClick={() => q.refetch()}>Retry</Button>} />;
  if (!data) return <TextSkeleton lines={4} />;
  return <section className="space-y-4" aria-label={`${kind} history`}>
    <div className="divide-y divide-border">
      {data.kind === "homework" && data.rows.map(row => <article key={row.id} className="space-y-2 py-4"><div className="flex flex-wrap justify-between gap-2"><div><h3 className="font-medium">{row.training_days?.day_label} · {row.training_days?.title ?? "Homework"}</h3><p className="text-xs text-muted-foreground">{new Date(row.created_at).toLocaleString()}</p></div><div className="flex flex-wrap items-center justify-end gap-2"><SaleBadge outcome={row.call_reviews?.sale_outcome} /><Badge tone={row.status === "approved" ? "green" : "neutral"}>{row.status}</Badge><span className="text-sm tabular-nums">{row.call_reviews?.overall != null ? `${row.call_reviews.overall}/100` : "Not scored"}</span></div></div>{row.feedback && <p className="text-sm text-muted-foreground">{row.feedback}</p>}{row.review_id ? <Link to="/portal/coach/$id" params={{ id: row.review_id }} className={btnClass("ghost", "sm")}><Play size={14} /> Recording & scorecard</Link> : row.link_url || row.recordingUrl ? <Button variant="ghost" size="sm" onClick={() => setRecordingId(recordingId === row.id ? null : row.id)}><Play size={14} /> {recordingId === row.id ? "Close recording" : "Review recording"}</Button> : null}{recordingId === row.id && <VantageMedia kind="audio" url={row.link_url} directSrc={row.recordingUrl} title="Homework recording" />}{row.call_reviews && <Poll id={row.call_reviews.id} status={row.call_reviews.status} refresh={() => { void q.refetch(); }} />}</article>)}
      {data.kind === "quizzes" && data.rows.map(row => <article key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><div><h3 className="font-medium">{row.training_days?.day_label} · {row.training_days?.title ?? "Knowledge check"}</h3><p className="text-xs text-muted-foreground">{new Date(row.created_at).toLocaleString()}</p></div><div className="flex items-center gap-3"><span className="font-semibold tabular-nums">{row.score}%</span><Badge tone={row.passed ? "green" : "neutral"}>{row.passed ? "Passed" : "Try again"}</Badge></div></article>)}
      {data.kind === "calls" && data.rows.map(row => <article key={row.id} className="space-y-2 py-4"><div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2"><div className="min-w-0"><div className="flex items-start gap-2"><h3 className="min-w-0 break-words font-medium">{row.custom_name || row.title}</h3>{row.starred && <Star size={16} role="img" aria-label="Starred recording" className="mt-0.5 shrink-0 fill-primary text-primary" />}</div>{row.custom_name && <p className="break-words text-xs text-muted-foreground">{row.title}</p>}<p className="text-xs text-muted-foreground">{new Date(row.created_at).toLocaleString()} · {row.source === "homework" ? "Homework" : row.source === "voice_practice" ? "AI practice" : "Uploaded call"}</p></div><div className="flex flex-wrap items-center justify-end gap-2"><SaleBadge outcome={row.sale_outcome} /><Badge tone={row.status === "done" ? "gold" : "neutral"}>{row.status === "done" ? `${row.overall ?? "—"}/100` : STATUS_LABEL[row.status] ?? row.status}</Badge></div></div>{row.summary && <p className="line-clamp-2 text-sm text-muted-foreground">{row.summary}</p>}<div className="flex flex-wrap gap-2"><Link to="/portal/coach/$id" params={{ id: row.id }} className={btnClass("ghost", "sm")}><Play size={14} /> Recording & scorecard</Link>{row.status === NOT_SCORED && <ScoreNowButton id={row.id} onStarted={() => { void q.refetch(); }} />}</div><Poll id={row.id} status={row.status} refresh={() => { void q.refetch(); }} /></article>)}
    </div>
    {!data.rows.length && <EmptyState title="No attempts yet" />}
    <div className="flex flex-wrap items-center gap-3"><Button size="sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</Button><span className="text-xs text-muted-foreground">Page {page + 1} · {data.count} total</span><Button size="sm" disabled={(page + 1) * 20 >= data.count} onClick={() => setPage(p => p + 1)}>Next</Button></div>
  </section>;
}