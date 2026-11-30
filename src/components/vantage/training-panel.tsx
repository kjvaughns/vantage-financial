import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Badge, Button, EmptyState, Field, Panel, TextSkeleton, Textarea, notify, type BadgeTone } from "@/components/portal/ui";
import { getApplicantTraining, overrideTraining, type DayState, type ReleaseStatus } from "@/lib/training.functions";

export const RELEASE_LABEL: Record<ReleaseStatus, string> = { full: "Full release", conditional: "Conditional release", try_again: "Try again", failed: "Failed" };
export const RELEASE_TONE: Record<ReleaseStatus, BadgeTone> = { full: "green", conditional: "gold", try_again: "amber", failed: "red" };

/** Release outcome picker shared by the review queue and the agent record. */
export function ReleaseControls({ pending, onDecide, feedback: outerFeedback }: { pending: ReleaseStatus | null; onDecide: (decision: ReleaseStatus, conditions: string, feedback: string) => void; feedback?: string }) {
  const [choice, setChoice] = useState<ReleaseStatus | null>(null);
  const [conditions, setConditions] = useState("");
  const [note, setNote] = useState("");
  const feedback = outerFeedback ?? note;
  const needsNote = choice === "try_again" || choice === "failed";
  const ready = choice && (choice === "conditional" ? !!conditions.trim() : needsNote ? !!feedback.trim() : true);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(Object.keys(RELEASE_LABEL) as ReleaseStatus[]).map((k) => (
          <Button key={k} type="button" size="sm" variant={choice === k ? "primary" : "secondary"} onClick={() => setChoice(k)} aria-pressed={choice === k}>{RELEASE_LABEL[k]}</Button>
        ))}
      </div>
      {choice === "conditional" && <Field label="Conditions" hint="What the agent must do while conditionally released. They'll see this in their email and in Training."><Textarea rows={3} value={conditions} onChange={(e) => setConditions(e.target.value)} placeholder="e.g. Shadow two live dial sessions this week" /></Field>}
      {needsNote && outerFeedback === undefined && <Field label="Note for the agent"><Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></Field>}
      {needsNote && outerFeedback !== undefined && !feedback.trim() && <p className="text-[12.5px] text-muted-foreground">Add feedback above so the agent knows why.</p>}
      {choice && (
        <Button variant="primary" className="w-full" loading={pending === choice} disabled={!ready || !!pending} onClick={() => choice && onDecide(choice, conditions, feedback)}>
          {choice === "full" ? "Fully release & email agent" : choice === "conditional" ? "Release with conditions & email agent" : choice === "try_again" ? "Give another attempt & email agent" : "Mark failed & email agent"}
        </Button>
      )}
    </div>
  );
}
import { NewContentBadge } from "@/components/vantage/new-content-badge";

export const STATE_LABEL: Record<DayState, string> = {
  locked: "Locked",
  open: "Ready",
  submitted: "Waiting on review",
  redo: "Needs another rep",
  approved: "Approved",
};
export const STATE_TONE: Record<DayState, BadgeTone> = {
  locked: "neutral",
  open: "gold",
  submitted: "blue",
  redo: "amber",
  approved: "green",
};

const fmt = (d?: string | null) => (d ? new Date(d).toLocaleString([], { dateStyle: "medium", timeStyle: "short" }) : "—");

/** Training section on the applicant/agent record: status, submissions and manual overrides. */
export function ApplicantTrainingPanel({ applicantId }: { applicantId: string }) {
  const qc = useQueryClient();
  const fetchFn = useServerFn(getApplicantTraining);
  const overrideFn = useServerFn(overrideTraining);
  const q = useQuery({ queryKey: ["applicant-training", applicantId], queryFn: () => fetchFn({ data: { applicantId } }) });
  const m = useMutation({
    mutationFn: (v: { action: "unlock" | "lock" | "approve_day" | "unapprove_day" | "pass_release" | "release"; dayId?: string; releaseDecision?: ReleaseStatus; conditions?: string; feedback?: string }) =>
      overrideFn({ data: { applicantId, ...v } }),
    onSuccess: () => {
      notify.success("Training updated");
      qc.invalidateQueries({ queryKey: ["applicant-training", applicantId] });
      qc.invalidateQueries({ queryKey: ["applicant", applicantId] });
    },
    onError: (e: Error) => notify.error("Couldn't update training", e.message),
  });

  if (q.isLoading) return <Panel><TextSkeleton lines={4} /></Panel>;
  if (q.error) return <Panel><EmptyState title="Couldn't load training" description={(q.error as Error).message} /></Panel>;
  const d = q.data!;
  if (!d.hasAccount)
    return (
      <Panel>
        <EmptyState title="No portal account yet" description="Training starts once this person creates their account and finishes onboarding." />
      </Panel>
    );
  const a = d.applicant as any;

  return (
    <div className="space-y-4">
      <Panel
        title="Training status"
        actions={
          a.unlocked && !a.onboarding_completed_at ? (
            a.training_unlocked_at ? (
              <Button size="sm" variant="ghost" loading={m.isPending} onClick={() => m.mutate({ action: "lock" })}>Remove manual unlock</Button>
            ) : null
          ) : !a.unlocked ? (
            <Button size="sm" variant="primary" loading={m.isPending} onClick={() => m.mutate({ action: "unlock" })}>Unlock training now</Button>
          ) : null
        }
      >
        <div className="grid gap-3 text-[13.5px] sm:grid-cols-3">
          <div><div className="p-label mb-1">Access</div>{a.unlocked ? (a.onboarding_completed_at ? "Unlocked (onboarding done)" : "Unlocked manually") : "Locked until onboarding is done"}</div>
          <div><div className="p-label mb-1">Release requested</div>{fmt(a.release_requested_at)}</div>
          <div><div className="p-label mb-1">Cleared to call</div>{a.cleared_to_call_at ? <Badge tone="green">{fmt(a.cleared_to_call_at)}</Badge> : "Not yet"}</div>
        </div>
      </Panel>

      <Panel title="Release" actions={a.release_status ? <Badge tone={RELEASE_TONE[a.release_status as ReleaseStatus]}>{RELEASE_LABEL[a.release_status as ReleaseStatus]}</Badge> : <Badge tone="neutral">Not released</Badge>}>
        {a.release_status === "conditional" && a.release_conditions && <p className="mb-3 text-[13px]"><span className="p-label">Conditions:</span> {a.release_conditions}</p>}
        <p className="mb-3 text-[13px] text-muted-foreground">Full or conditional release clears the agent to call and unlocks release courses. Try again reopens the release call; Failed closes it.</p>
        <ReleaseControls
          pending={m.isPending && m.variables?.action === "release" ? m.variables.releaseDecision ?? null : null}
          onDecide={(decision, conditions, feedback) => confirm(`${RELEASE_LABEL[decision]} — this emails the agent. Continue?`) && m.mutate({ action: "release", releaseDecision: decision, conditions, feedback })}
        />
      </Panel>

      {d.track.map(({ day, state }) => {
        const subs = d.submissions.filter((s) => s.day_id === day.id);
        return (
          <Panel
            key={day.id}
            title={<span>{day.day_label ? `${day.day_label} · ` : ""}{day.title}</span>}
            actions={
              <div className="flex items-center gap-2">
                <NewContentBadge createdAt={day.created_at} />
                <Badge tone={STATE_TONE[state]}>{STATE_LABEL[state]}</Badge>
                {state === "approved" ? (
                  <Button size="sm" variant="ghost" disabled={m.isPending} onClick={() => m.mutate({ action: "unapprove_day", dayId: day.id })}>Undo</Button>
                ) : day.is_release ? null : (
                  <Button size="sm" variant="secondary" disabled={m.isPending} onClick={() => m.mutate({ action: "approve_day", dayId: day.id })}>Approve day</Button>
                )}
              </div>
            }
          >
            {subs.length === 0 ? (
              <p className="text-[13px] text-muted-foreground">No submissions yet.</p>
            ) : (
              <ul className="space-y-3">
                {subs.map((s) => (
                  <li key={s.id} className="rounded-md border border-border p-3 text-[13px]">
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <Badge tone={s.status === "approved" ? "green" : s.status === "redo" ? "amber" : s.status === "replaced" ? "neutral" : "blue"}>{s.status === "submitted" ? "Waiting" : s.status === "redo" ? "Sent back" : s.status === "replaced" ? "Replaced" : "Approved"}</Badge>
                      <span className="text-muted-foreground">{fmt(s.created_at)}</span>
                    </div>
                    {s.file_url && <video src={s.file_url} controls className="mt-2 w-full max-w-lg rounded" />}
                    {s.link_url && <a href={s.link_url} target="_blank" rel="noreferrer" className="text-primary underline">Open homework recording / link</a>}
                    {s.note && <p className="mt-1">{s.note}</p>}
                    {s.feedback && <p className="mt-1 text-muted-foreground">Feedback: {s.feedback}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        );
      })}
    </div>
  );
}
