import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus, Trash2 } from "lucide-react";
import { Button, Field, IconButton, Input, Select, Textarea, Toggle, notify } from "@/components/portal/ui";
import { getQuizEditor, saveQuizEditor } from "@/lib/training-learning.functions";
import type { QuizQuestion } from "@/lib/training-learning";

export function TrainingQuizEditor({ dayId }: { dayId: string }) {
  const getFn = useServerFn(getQuizEditor);
  const q = useQuery({ queryKey: ["quiz-editor", dayId], queryFn: () => getFn({ data: { dayId } }) });
  if (q.isLoading) return <p className="text-sm text-muted-foreground">Loading quiz…</p>;
  if (!q.data || q.error) return <p className="text-sm text-destructive">Couldn't load quiz settings.</p>;
  return <QuizForm dayId={dayId} initial={q.data} />;
}

function QuizForm({ dayId, initial }: { dayId: string; initial: { questions: QuizQuestion[]; published: boolean } }) {
  const qc = useQueryClient();
  const saveFn = useServerFn(saveQuizEditor);
  const [questions, setQuestions] = useState(initial.questions);
  const [published, setPublished] = useState(initial.published);
  const setQuestion = (id: string, patch: Partial<QuizQuestion>) => setQuestions(qs => qs.map(q => q.id === id ? { ...q, ...patch } : q));
  const save = useMutation({ mutationFn: () => saveFn({ data: { dayId, questions, published } }), onSuccess: () => { notify.success("Knowledge check saved"); void qc.invalidateQueries({ queryKey: ["day-knowledge", dayId] }); }, onError: (e: Error) => notify.error("Couldn't save quiz", e.message) });
  return <section className="mt-6 space-y-4 border-t border-border pt-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-sm font-semibold">Daily knowledge check · {questions.length}/10</h3><Toggle label="Published" checked={published} onChange={setPublished} /></div>
    {questions.map((q, i) => <div key={q.id} className="space-y-3 border-b border-border pb-4">
      <div className="flex items-center justify-between"><span className="text-xs text-muted-foreground">Question {i + 1}</span><IconButton label="Delete question" size="sm" onClick={() => setQuestions(qs => qs.filter(x => x.id !== q.id))}><Trash2 size={14} /></IconButton></div>
      <Field label="Question"><Input value={q.question} onChange={e => setQuestion(q.id, { question: e.target.value })} /></Field>
      <div className="grid gap-3 sm:grid-cols-2">{q.options.map((o, oi) => <Field key={oi} label={`Answer ${oi + 1}`}><Input value={o} onChange={e => setQuestion(q.id, { options: q.options.map((value, index) => index === oi ? e.target.value : value) })} /></Field>)}</div>
      <Field label="Correct answer"><Select value={q.correctIndex} onChange={e => setQuestion(q.id, { correctIndex: Number(e.target.value) })}>{q.options.map((o, oi) => <option key={oi} value={oi}>Answer {oi + 1}: {o}</option>)}</Select></Field>
      <Field label="Explanation"><Textarea rows={2} value={q.explanation} onChange={e => setQuestion(q.id, { explanation: e.target.value })} /></Field>
    </div>)}
    <div className="flex flex-wrap gap-2"><Button disabled={questions.length >= 10} onClick={() => setQuestions(qs => [...qs, { id: crypto.randomUUID(), question: "", options: ["", "", "", ""], correctIndex: 0, explanation: "" }])}><Plus size={14} /> Add question</Button><Button variant="primary" loading={save.isPending} onClick={() => save.mutate()}>Save knowledge check</Button></div>
    {published && questions.length < 5 && <p className="text-sm text-destructive">Add at least 5 questions to publish.</p>}
  </section>;
}