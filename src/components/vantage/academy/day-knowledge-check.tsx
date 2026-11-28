import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, ChevronLeft, ChevronRight, RotateCcw } from "lucide-react";
import { Badge, Button, Radio, notify } from "@/components/portal/ui";
import { getDayKnowledge, submitDayKnowledge } from "@/lib/training-learning.functions";
import type { QuizFeedback } from "@/lib/training-learning";

export function DayKnowledgeCheck({ dayId }: { dayId: string }) {
  const qc = useQueryClient();
  const getFn = useServerFn(getDayKnowledge);
  const submitFn = useServerFn(submitDayKnowledge);
  const q = useQuery({ queryKey: ["day-knowledge", dayId], queryFn: () => getFn({ data: { dayId } }) });
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [index, setIndex] = useState(0);
  const [retaking, setRetaking] = useState(false);
  const [result, setResult] = useState<{ score: number; passed: boolean; results: QuizFeedback[] } | null>(null);
  const submit = useMutation({
    mutationFn: () => submitFn({ data: { dayId, revision: q.data?.revision ?? 0, questionIds: (q.data?.questions ?? []).map(x => x.id), answers: (q.data?.questions ?? []).map(x => answers[x.id] ?? -1) } }),
    onSuccess: r => { setResult(r); void qc.invalidateQueries({ queryKey: ["day-knowledge", dayId] }); void qc.invalidateQueries({ queryKey: ["my-training"] }); },
    onError: (e: Error) => notify.error("Couldn't submit quiz", e.message),
  });
  if (q.isLoading) return <p className="text-sm text-muted-foreground">Loading knowledge check…</p>;
  if (q.error) return <p role="alert" className="text-sm text-destructive">Couldn't load knowledge check. <Button size="sm" onClick={() => q.refetch()}>Retry</Button></p>;
  if (!q.data?.required) return null;
  const questions = q.data.questions;
  const question = questions[index];
  const allAnswered = questions.every(x => answers[x.id] !== undefined);
  const reset = () => { setAnswers({}); setResult(null); setIndex(0); setRetaking(true); };
  return <section className="space-y-4 border-t border-border pt-5" aria-label="Daily knowledge check">
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="font-semibold">02 / Knowledge check</h3><Badge tone={q.data.passed ? "green" : "neutral"}>{q.data.passed ? "Passed" : "80% to pass"}</Badge></div>
    {result ? <div className="space-y-4">
      <p role="status" className="font-semibold">{result.passed ? "Passed" : "Not passed"} · {result.score}%</p>
      {result.results.map((r, i) => <div key={r.id} className="border-b border-border pb-3 text-sm"><div className="flex items-start gap-2"><Badge tone={r.correct ? "green" : "red"}>{r.correct ? "Correct" : "Review"}</Badge><p className="font-medium">{i + 1}. {r.question}</p></div><p className="mt-2 text-muted-foreground">Your answer: {r.options[r.chosen]}</p>{!r.correct && <p>Correct answer: {r.options[r.correctIndex]}</p>}<p className="mt-1 text-muted-foreground">{r.explanation}</p></div>)}
      <Button onClick={reset}><RotateCcw size={14} /> Retake quiz</Button>
    </div> : q.data.passed && !retaking ? <div className="flex flex-wrap items-center justify-between gap-3"><span className="flex items-center gap-2 text-sm"><Check size={16} className="text-primary" /> Knowledge check complete</span><Button size="sm" variant="ghost" onClick={reset}><RotateCcw size={14} /> Practice again</Button></div> : question ? <div className="space-y-4">
      <p className="text-xs text-muted-foreground">Question {index + 1} of {questions.length}</p>
      <h4 className="text-base font-medium">{question.question}</h4>
      <div className="space-y-2">{question.options.map((option, i) => <div key={i} className={`rounded-md border p-3 ${answers[question.id] === i ? "border-primary bg-primary/10" : "border-border"}`}><Radio name={`daily-${question.id}`} label={option} checked={answers[question.id] === i} onChange={() => setAnswers(a => ({ ...a, [question.id]: i }))} /></div>)}</div>
      <div className="flex flex-wrap justify-between gap-2"><Button onClick={() => setIndex(i => i - 1)} disabled={index === 0}><ChevronLeft size={14} /> Previous</Button>{index < questions.length - 1 ? <Button variant="primary" disabled={answers[question.id] === undefined} onClick={() => setIndex(i => i + 1)}>Next <ChevronRight size={14} /></Button> : <Button variant="primary" loading={submit.isPending} disabled={!allAnswered} onClick={() => submit.mutate()}>Submit quiz</Button>}</div>
    </div> : null}
    {!!q.data.attempts.length && <details className="text-xs text-muted-foreground"><summary className="cursor-pointer">Quiz history</summary><ul className="mt-2 space-y-1">{q.data.attempts.map(a => <li key={a.id}>{new Date(a.created_at).toLocaleString()} · {a.score}% · {a.passed ? "Passed" : "Not passed"}{a.revision !== q.data.revision ? " · Previous version" : ""}</li>)}</ul></details>}
  </section>;
}