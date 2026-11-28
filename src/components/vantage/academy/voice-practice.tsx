import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AudioLines, Check, Download, Mic, MicOff, Phone, PhoneOff, Play, RotateCcw } from "lucide-react";
import { Badge, Button, Field, IconButton, Select, Textarea, btnClass, notify } from "@/components/portal/ui";
import { useLiveVoice, type LiveEvent } from "@/hooks/use-live-voice";
import { usePracticeRecording } from "@/hooks/use-practice-recording";
import { finishVoicePractice, listVoicePractice, prepareVoicePractice } from "@/lib/roleplay.functions";
import { appendRoleplayTranscript, canSubmitRoleplay, MAX_ROLEPLAY_BYTES, recordingExtension, type RoleplaySetup, type RoleplayTranscript } from "@/lib/roleplay";
import { supabase } from "@/integrations/supabase/client";
import { submitHomework } from "@/lib/training.functions";
import { VantageMedia } from "@/components/media/VantageMedia";
import { useReviewPolling } from "@/components/vantage/coach";
import { formatLearningTime } from "@/lib/training-learning";

type Attempt = Awaited<ReturnType<typeof listVoicePractice>>[number];

export function VoicePractice({ dayId, canSubmit, isRelease }: { dayId: string; canSubmit: boolean; isRelease: boolean }) {
  const qc = useQueryClient();
  const prepareFn = useServerFn(prepareVoicePractice);
  const finishFn = useServerFn(finishVoicePractice);
  const listFn = useServerFn(listVoicePractice);
  const submitFn = useServerFn(submitHomework);
  const q = useQuery({ queryKey: ["voice-practice", dayId], queryFn: () => listFn({ data: { dayId } }) });
  const [setup, setSetup] = useState<Omit<RoleplaySetup, "dayId">>({ leadType: "veteran", difficulty: "intermediate", coverage: "random" });
  const [preparing, setPreparing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [usage, setUsage] = useState<number | null>(null);
  const [captions, setCaptions] = useState<RoleplayTranscript[]>([]);
  const [picked, setPicked] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [reviewing, setReviewing] = useState<string | null>(null);
  const session = useRef<{ attemptId: string; profileId: string } | null>(null);
  const retained = useRef<Blob | null>(null);
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null);
  const cancelled = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; cancelled.current = true; };
  }, []);
  useEffect(() => () => { if (downloadUrl) URL.revokeObjectURL(downloadUrl); }, [downloadUrl]);

  const saveRecording = async (blob: Blob) => {
    const current = session.current;
    if (!current) return;
    retained.current = blob;
    if (mounted.current) { setSaving(true); setSaveError(null); setDownloadUrl(URL.createObjectURL(blob)); }
    try {
      if (blob.size > MAX_ROLEPLAY_BYTES) throw new Error("This recording exceeds 100 MB. Download it before leaving this page.");
      const extension = recordingExtension(blob.type);
      const path = `${current.profileId}/${current.attemptId}.${extension}`;
      const { data: existing } = await supabase.storage.from("call-recordings").list(current.profileId, { search: `${current.attemptId}.`, limit: 10 });
      if (!existing?.some(f => f.name === `${current.attemptId}.${extension}`)) {
        const { error } = await supabase.storage.from("call-recordings").upload(path, blob, { contentType: blob.type.split(";")[0], upsert: false });
        if (error) throw new Error("Couldn't upload the recording. Keep this page open and try saving again.");
      }
      // Read-only closing status can lag final transcript drain; retry saving only, never start another voice session.
      let completed = false;
      for (let i = 0; i < 8; i++) {
        try { await finishFn({ data: { attemptId: current.attemptId, mime: blob.type } }); completed = true; break; }
        catch (e) { if (!(e instanceof Error) || !e.message.includes("still closing") || i === 7) throw e; await new Promise(resolve => setTimeout(resolve, 2000)); }
      }
      if (completed) { retained.current = null; void qc.invalidateQueries({ queryKey: ["voice-practice", dayId] }); }
    } catch (e) { if (mounted.current) setSaveError(e instanceof Error ? e.message : "Couldn't save the recording."); }
    finally { if (mounted.current) setSaving(false); }
  };
  const recording = usePracticeRecording(blob => { void saveRecording(blob); });
  const handleEvent = (event: LiveEvent) => {
    if (event.type === "app.stopping" || event.type === "app.closed") { recording.stop(); recording.cancelPreparation(); }
    if ((event.type === "session.usage.updated" || event.type === "session.closed") && typeof event.usage?.seconds === "number") setUsage(Math.max(0, event.usage.seconds));
    if ((event.type === "session.input_transcript.delta" || event.type === "session.output_transcript.delta") && typeof event["delta"] === "string") {
      const row: RoleplayTranscript = { speaker: event.type === "session.input_transcript.delta" ? "Agent" : "Prospect", text: event["delta"], start: typeof event["start_ms"] === "number" ? event["start_ms"] : 0, end: typeof event["end_ms"] === "number" ? event["end_ms"] : 0 };
      setCaptions(rows => appendRoleplayTranscript(rows, row));
    }
    if (event.type === "app.closed") void qc.invalidateQueries({ queryKey: ["voice-practice", dayId] });
  };
  const voice = useLiveVoice({ onEvent: handleEvent, onStreams: recording.capture });
  const active = ["connecting", "connected", "stopping"].includes(voice.status);
  useEffect(() => { if (recording.error && active) voice.stop(); }, [recording.error, active, voice.stop]);
  useEffect(() => {
    if (voice.status !== "connected") return;
    const started = Date.now();
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [voice.status]);
  const start = async () => {
    cancelled.current = false;
    setPreparing(true); setCaptions([]); setUsage(null); setElapsed(0); setSaveError(null); retained.current = null;
    try {
      recording.prepare();
      const prepared = await prepareFn({ data: { dayId, ...setup } });
      if (cancelled.current || !mounted.current) { recording.cancelPreparation(); return; }
      session.current = prepared;
      voice.start(prepared.ticket);
    } catch (e) { recording.cancelPreparation(); notify.error("Couldn't start practice", e instanceof Error ? e.message : "Try again."); }
    finally { if (mounted.current) setPreparing(false); }
  };
  const end = () => { cancelled.current = true; recording.stop(); recording.cancelPreparation(); voice.stop(); };
  const submit = useMutation({ mutationFn: () => submitFn({ data: { dayId, attemptId: picked ?? "", note: note.trim() || null } }), onSuccess: () => { notify.success(isRelease ? "Release attempt submitted" : "Homework submitted"); setPicked(null); setNote(""); void qc.invalidateQueries({ queryKey: ["my-training"] }); void qc.invalidateQueries({ queryKey: ["voice-practice", dayId] }); }, onError: (e: Error) => notify.error("Couldn't submit attempt", e.message) });

  return <section className="space-y-5" aria-label="AI voice practice">
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="flex items-center gap-2 font-semibold"><AudioLines size={18} className="text-primary" /> Vantage AI Sales Coach</h3><Badge tone={recording.recording ? "red" : "neutral"}>{recording.recording ? "Recording both voices" : "Simulated prospect"}</Badge></div>
    <div className="grid gap-3 sm:grid-cols-3">
      <Field label="Lead type"><Select aria-label="Practice lead type" disabled={active || preparing || saving} value={setup.leadType} onChange={e => setSetup(s => ({ ...s, leadType: e.target.value === "final_expense" ? "final_expense" : "veteran" }))}><option value="veteran">Veteran</option><option value="final_expense">Final Expense</option></Select></Field>
      <Field label="Difficulty"><Select aria-label="Practice difficulty" disabled={active || preparing || saving} value={setup.difficulty} onChange={e => setSetup(s => ({ ...s, difficulty: e.target.value === "beginner" ? "beginner" : e.target.value === "advanced" ? "advanced" : "intermediate" }))}><option value="beginner">Beginner · practice only</option><option value="intermediate">Intermediate · official homework</option><option value="advanced">Advanced · practice only</option></Select></Field>
      <Field label="Coverage scenario"><Select aria-label="Practice coverage" disabled={active || preparing || saving} value={setup.coverage} onChange={e => setSetup(s => ({ ...s, coverage: e.target.value === "with" ? "with" : e.target.value === "without" ? "without" : "random" }))}><option value="random">Randomized</option><option value="with">Has coverage</option><option value="without">No coverage</option></Select></Field>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3 border-y border-border py-4">
      <div><span className="text-2xl font-semibold tabular-nums">{formatLearningTime(elapsed * 1000)}</span><p role="status" className="text-xs text-muted-foreground">{preparing ? "Preparing practice…" : saving ? "Saving recording…" : voice.status === "connected" ? "Live roleplay" : voice.status === "connecting" ? "Connecting…" : voice.status === "stopping" ? "Finishing call…" : "Ready to practice"}</p></div>
      <div className="flex flex-wrap items-center gap-2"><IconButton label={voice.muted ? "Unmute microphone" : "Mute microphone"} disabled={voice.status !== "connected"} onClick={() => voice.setMuted(!voice.muted)}>{voice.muted ? <MicOff size={17} /> : <Mic size={17} />}</IconButton>{active || preparing ? <Button variant="destructive" disabled={voice.status === "stopping"} onClick={end}><PhoneOff size={15} /> End call</Button> : <Button variant="primary" disabled={saving || !!retained.current} onClick={() => { void start(); }}><Phone size={15} /> Start roleplay</Button>}</div>
    </div>
    <p className="text-xs text-muted-foreground">Microphone access is used for your voice and practice recording.</p>
    {voice.playbackBlocked && <Button onClick={voice.resumePlayback}><Play size={15} /> Play prospect audio</Button>}
    {(voice.error || recording.error) && <p role="alert" className="text-sm text-destructive">{voice.error || recording.error}</p>}
    {usage !== null && <p className="text-xs text-muted-foreground">Voice usage: {usage.toFixed(0)} seconds{voice.finalized === false ? " · Final usage unconfirmed" : ""}</p>}
    {!!captions.length && active && <details><summary className="cursor-pointer text-xs text-muted-foreground">Live transcript</summary><div className="mt-2 max-h-48 overflow-y-auto space-y-2 text-sm">{captions.map((c, i) => <p key={i}><span className="font-medium text-primary">{c.speaker}: </span>{c.text}</p>)}</div></details>}
    {saveError && <div className="space-y-2"><p role="alert" className="text-sm text-destructive">{saveError}</p><Button disabled={saving} onClick={() => { if (retained.current) void saveRecording(retained.current); }}><RotateCcw size={14} /> Retry saving</Button>{downloadUrl && <a href={downloadUrl} download="vantage-roleplay.webm" className={btnClass("ghost", "sm")}><Download size={14} /> Download recording</a>}</div>}
    <div className="space-y-3 border-t border-border pt-4"><h3 className="font-semibold">Practice attempts</h3>{q.error ? <p className="text-destructive">Couldn't load attempts. <Button size="sm" onClick={() => q.refetch()}>Retry</Button></p> : q.isLoading ? <p className="text-sm text-muted-foreground">Loading attempts…</p> : !q.data?.length ? <p className="text-sm text-muted-foreground">No attempts yet.</p> : q.data.map((attempt, index) => <PracticeAttempt key={attempt.id} attempt={attempt} number={(q.data?.length ?? 0) - index} selected={picked === attempt.id} open={reviewing === attempt.id} onOpen={() => setReviewing(reviewing === attempt.id ? null : attempt.id)} canSubmit={canSubmit} onSelect={() => setPicked(attempt.id)} onChange={() => { void q.refetch(); }} />)}</div>
    {picked && canSubmit && <div className="space-y-3 border-t border-border pt-4"><Field label="Note for your coach (optional)"><Textarea rows={2} maxLength={2000} value={note} onChange={e => setNote(e.target.value)} /></Field><Button variant="primary" loading={submit.isPending} disabled={active || saving} onClick={() => submit.mutate()}><Check size={14} /> {isRelease ? "Submit selected release attempt" : "Submit selected homework"}</Button></div>}
  </section>;
}

function PracticeAttempt({ attempt, number, selected, open, onOpen, canSubmit, onSelect, onChange }: { attempt: Attempt; number: number; selected: boolean; open: boolean; onOpen: () => void; canSubmit: boolean; onSelect: () => void; onChange: () => void }) {
  useReviewPolling(attempt.review_id ?? "", attempt.review?.status ?? "done", onChange);
  const eligible = canSubmitRoleplay({ difficulty: attempt.difficulty, status: attempt.status, reviewStatus: attempt.review?.status ?? null, submissionId: attempt.submission_id });
  const segments = attempt.transcript.map(row => ({ start: row.start, end: row.end, text: row.text, speaker: row.speaker }));
  return <article className={`space-y-3 rounded-md border p-3 ${selected ? "border-primary" : "border-border"}`}>
    <div className="flex flex-wrap items-center justify-between gap-2"><div><h4 className="font-medium">Attempt {number}</h4><p className="text-xs text-muted-foreground">{attempt.lead_type === "veteran" ? "Veteran" : "Final Expense"} · {attempt.difficulty} · {formatLearningTime(attempt.duration_seconds * 1000)}</p></div><Badge tone={attempt.review?.status === "done" ? "gold" : "neutral"}>{attempt.submission_id ? "Submitted" : attempt.review?.status === "done" ? `${attempt.review.overall ?? "—"}/100` : attempt.review?.status === "failed" ? "Analysis failed" : attempt.review ? "Analyzing…" : attempt.status === "prepared" ? "Not connected" : attempt.status === "live" ? "Call in progress" : "Recording not saved"}</Badge></div>
    <div className="flex flex-wrap gap-2">{attempt.recordingUrl && <Button size="sm" variant="ghost" onClick={onOpen}><Play size={13} /> {open ? "Close recording" : "Review recording"}</Button>}{attempt.review_id && <Link to="/portal/coach/$id" params={{ id: attempt.review_id }} className={btnClass("ghost", "sm")}>Scorecard</Link>}{eligible && canSubmit && <Button size="sm" variant={selected ? "primary" : "secondary"} onClick={onSelect}>{selected && <Check size={13} />}{selected ? "Selected" : "Select for review"}</Button>}</div>
    {open && attempt.recordingUrl && <VantageMedia kind="audio" directSrc={attempt.recordingUrl} segments={segments} fallbackText={attempt.review?.transcript_text} title={`Practice attempt ${number}`} />}
    {attempt.error && <p className="text-xs text-destructive">{attempt.error}</p>}
  </article>;
}