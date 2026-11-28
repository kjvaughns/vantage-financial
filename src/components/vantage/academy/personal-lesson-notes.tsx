import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Clock3, Plus, Trash2 } from "lucide-react";
import { Button, IconButton, Textarea, notify } from "@/components/portal/ui";
import { getLearningState, saveLearningNote, saveLearningProgress } from "@/lib/training-learning.functions";
import { formatLearningTime, type LearningNote } from "@/lib/training-learning";

export function PersonalLessonNotes({ targetType, targetId, currentMs, onSeek }: { targetType: "day" | "lesson"; targetId: string; currentMs: number; onSeek: (ms: number) => void }) {
  const qc = useQueryClient();
  const getFn = useServerFn(getLearningState);
  const noteFn = useServerFn(saveLearningNote);
  const progressFn = useServerFn(saveLearningProgress);
  const target = { targetType, targetId };
  const key = ["learning-state", targetType, targetId];
  const q = useQuery({ queryKey: key, queryFn: () => getFn({ data: target }) });
  const [draft, setDraft] = useState("");
  const [draftMs, setDraftMs] = useState<number | null>(null);
  const time = useRef(currentMs);
  const lastSaved = useRef(0);
  time.current = currentMs;
  const note = useMutation({
    mutationFn: ({ value, remove = false }: { value: LearningNote; remove?: boolean }) => noteFn({ data: { ...target, note: value, remove } }),
    onSuccess: () => { void qc.invalidateQueries({ queryKey: key }); },
    onError: (e: Error) => notify.error("Couldn't save note", e.message),
  });
  useEffect(() => {
    const save = () => {
      const ms = Math.floor(time.current);
      if (ms < 1 || ms === lastSaved.current) return;
      lastSaved.current = ms;
      void progressFn({ data: { targetType, targetId, positionMs: ms } }).catch(() => { lastSaved.current = 0; });
    };
    const timer = setInterval(save, 10000);
    return () => { clearInterval(timer); save(); };
  }, [targetType, targetId, progressFn]);
  const add = () => {
    if (!draft.trim()) return;
    note.mutate({ value: { id: crypto.randomUUID(), ms: draftMs ?? Math.floor(currentMs), text: draft.trim() } }, { onSuccess: () => { setDraft(""); setDraftMs(null); } });
  };
  return (
    <aside className="min-w-0 space-y-3" aria-label="My lesson notes">
      <div className="flex items-center justify-between gap-2"><h3 className="text-sm font-semibold">My Notes</h3><span className="text-xs text-muted-foreground" aria-live="polite">{note.isPending ? "Saving…" : "Private"}</span></div>
      {!!q.data?.positionMs && currentMs < 1000 && <Button size="sm" variant="ghost" onClick={() => onSeek(q.data?.positionMs ?? 0)}><Clock3 size={14} /> Resume at {formatLearningTime(q.data.positionMs)}</Button>}
      {q.error ? <p role="alert" className="text-sm text-destructive">Couldn't load your notes. <Button size="sm" onClick={() => q.refetch()}>Retry</Button></p> : (
        <div className="max-h-72 space-y-3 overflow-y-auto">
          {(q.data?.notes ?? []).map(n => <NoteRow key={n.id + n.text} note={n} onSeek={onSeek} saving={note.isPending} onSave={value => note.mutate({ value })} onRemove={() => note.mutate({ value: n, remove: true })} />)}
          {!q.isLoading && !q.data?.notes.length && <p className="text-xs text-muted-foreground">No notes yet.</p>}
        </div>
      )}
      <form onSubmit={e => { e.preventDefault(); add(); }} className="space-y-2">
        <Textarea aria-label="New lesson note" rows={3} maxLength={3000} placeholder="Write a note…" value={draft} onChange={e => { if (draftMs === null) setDraftMs(Math.floor(currentMs)); setDraft(e.target.value); }} />
        <div className="flex items-center justify-between gap-2"><span className="text-xs tabular-nums text-muted-foreground">{formatLearningTime(draftMs ?? currentMs)}</span><Button size="sm" type="submit" loading={note.isPending} disabled={q.isLoading || !!q.error || !draft.trim()}><Plus size={14} /> Add note</Button></div>
      </form>
    </aside>
  );
}

function NoteRow({ note, onSeek, onSave, onRemove, saving }: { note: LearningNote; onSeek: (ms: number) => void; onSave: (note: LearningNote) => void; onRemove: () => void; saving: boolean }) {
  const [text, setText] = useState(note.text);
  return <div className="border-b border-border pb-3">
    <div className="flex items-center justify-between"><Button size="sm" variant="ghost" onClick={() => onSeek(note.ms)}><Clock3 size={12} /> {formatLearningTime(note.ms)}</Button><IconButton size="sm" label="Delete note" disabled={saving} onClick={onRemove}><Trash2 size={14} /></IconButton></div>
    <Textarea aria-label={`Note at ${formatLearningTime(note.ms)}`} rows={2} value={text} maxLength={3000} onChange={e => setText(e.target.value)} onBlur={() => { if (text.trim() && text.trim() !== note.text) onSave({ ...note, text: text.trim() }); }} />
  </div>;
}