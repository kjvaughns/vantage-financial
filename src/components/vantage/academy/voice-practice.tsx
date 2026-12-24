import { useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { AudioLines, Check, Download, Mic, MicOff, Pencil, Phone, PhoneOff, Play, RotateCcw, Star, X } from "lucide-react";
import { Badge, Button, Field, IconButton, Input, Select, Textarea, btnClass, notify } from "@/components/portal/ui";
import { useLiveVoice, type LiveEvent } from "@/hooks/use-live-voice";
import { usePracticeRecording } from "@/hooks/use-practice-recording";
import { discardVoicePractice, explainVoicePracticeNeed, finishVoicePractice, labelVoicePractice, getHomeworkDifficulties, listVoicePractice, prepareVoicePractice } from "@/lib/roleplay.functions";
import { RESTART_WINDOW_SECONDS, allowedRoleplayDifficulties, appendRoleplayTranscript, canSubmitRoleplay, homeworkDifficulty, roleplaySubmissionIssue, MAX_ROLEPLAY_BYTES, recordingExtension, type RoleplaySetup, type RoleplayTranscript } from "@/lib/roleplay";
import { supabase } from "@/integrations/supabase/client";
import { submitHomework, type TrainingSubmission } from "@/lib/training.functions";
import { MAX_HOMEWORK_VERSIONS } from "@/lib/training-homework";
import { VantageMedia } from "@/components/media/VantageMedia";
import { SaleBadge, ScoreNowButton, useReviewPolling } from "@/components/vantage/coach";
import { NOT_SCORED, reviewSettled } from "@/lib/coach-scoring";
import { formatLearningTime } from "@/lib/training-learning";
import type { RoleplayClient } from "@/lib/roleplay-client";
import { RoleplayClientDetails } from "./roleplay-client";

type Attempt = Awaited<ReturnType<typeof listVoicePractice>>[number];

export function VoicePractice({ dayId, canSubmit, isRelease, dayLabel, daySlug, practiceOnly = false, pending = [] }: { dayId: string; canSubmit: boolean; isRelease: boolean; dayLabel?: string | null; daySlug?: string; practiceOnly?: boolean; pending?: TrainingSubmission[] }) {
  const requiredDifficulty = homeworkDifficulty({ day_label: dayLabel ?? null, slug: daySlug ?? "", is_release: isRelease });
  const rules = useQuery({ queryKey: ["homework-difficulties", dayId], queryFn: () => getHomeworkDifficulties({ data: { dayId } }), enabled: !practiceOnly });
  // The server reads the stored day, matching preparation and submission checks; props are only a first-render fallback.
  const allowedDifficulties = rules.data?.allowed ?? allowedRoleplayDifficulties(requiredDifficulty);
  const lowestAllowed = allowedDifficulties[0] ?? requiredDifficulty;
  const difficultyLabel = allowedDifficulties.map(d => d === "beginner" ? "Beginner" : d === "advanced" ? "Advanced" : "Intermediate").join(" or ");
  const qc = useQueryClient();
  const prepareFn = useServerFn(prepareVoicePractice);
  const finishFn = useServerFn(finishVoicePractice);
  const submitFn = useServerFn(submitHomework);
  const discardFn = useServerFn(discardVoicePractice);
  const sessions = useRef(new Map<string, { attemptId: string; profileId: string }>());
  const discarded = useRef(new Set<string>());
  const [setup, setSetup] = useState<Omit<RoleplaySetup, "dayId" | "practiceOnly">>({ leadType: "veteran", difficulty: practiceOnly ? "intermediate" : lowestAllowed, coverage: "random" });
  useEffect(() => { setSetup(s => ({ ...s, difficulty: practiceOnly ? "intermediate" : lowestAllowed })); setPicked(null); }, [dayId, practiceOnly, lowestAllowed]);
  const [preparing, setPreparing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [usage, setUsage] = useState<number | null>(null);
  const [captions, setCaptions] = useState<RoleplayTranscript[]>([]);
  const [client, setClient] = useState<RoleplayClient | null>(null);
  const clientCard = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const [replaceId, setReplaceId] = useState("");
  // Bumped on every new call and saved recording so the history jumps back to the newest attempts.
  const [historyReset, setHistoryReset] = useState(0);
  const full = pending.length >= MAX_HOMEWORK_VERSIONS;
  const replacing = pending.some((s) => s.id === replaceId);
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

  const saveRecording = async (blob: Blob, owner: string | null) => {
    // Each recording saves only against the attempt that produced it; discarded attempts' late recordings are dropped.
    if (!owner || discarded.current.has(owner)) return;
    const current = sessions.current.get(owner);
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
      for (let i = 0; i < 16; i++) {
        try { await finishFn({ data: { attemptId: current.attemptId, mime: blob.type } }); completed = true; break; }
        catch (e) { if (!(e instanceof Error) || !e.message.includes("still closing") || i === 15) throw e; await new Promise(resolve => setTimeout(resolve, 2000)); }
      }
      if (completed) { retained.current = null; if (mounted.current) setHistoryReset(n => n + 1); void qc.invalidateQueries({ queryKey: ["voice-practice"] }); }
    } catch (e) { if (mounted.current) setSaveError(e instanceof Error ? e.message : "Couldn't save the recording."); }
    finally { if (mounted.current) setSaving(false); }
  };
  const recording = usePracticeRecording((blob, owner) => { void saveRecording(blob, owner); });
  const handleEvent = (event: LiveEvent) => {
    if (event.type === "app.stopping" || event.type === "app.closed") { recording.stop(); recording.cancelPreparation(); }
    if ((event.type === "session.usage.updated" || event.type === "session.closed") && typeof event.usage?.seconds === "number") setUsage(Math.max(0, event.usage.seconds));
    if ((event.type === "session.input_transcript.delta" || event.type === "session.output_transcript.delta") && typeof event["delta"] === "string") {
      const row: RoleplayTranscript = { speaker: event.type === "session.input_transcript.delta" ? "Agent" : "Prospect", text: event["delta"], start: typeof event["start_ms"] === "number" ? event["start_ms"] : 0, end: typeof event["end_ms"] === "number" ? event["end_ms"] : 0 };
      setCaptions(rows => appendRoleplayTranscript(rows, row));
    }
    if (event.type === "app.closed") void qc.invalidateQueries({ queryKey: ["voice-practice"] });
  };
  const voice = useLiveVoice({ onEvent: handleEvent, onStream: (stream: MediaStream) => recording.capture(stream, session.current?.attemptId ?? null) });
  const active = ["connecting", "connected", "stopping"].includes(voice.status);
  useEffect(() => {
    if (client) clientCard.current?.scrollIntoView({ block: "nearest", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [client]);
  useEffect(() => {
    if (voice.status !== "connected") return;
    const started = Date.now();
    const timer = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, [voice.status]);
  const start = async () => {
    voice.prepareAudio();
    cancelled.current = false;
    setHistoryReset(n => n + 1);
    setPreparing(true); setClient(null); setCaptions([]); setUsage(null); setElapsed(0); setSaveError(null); retained.current = null;
    try {
      recording.prepare();
      const prepared = await prepareFn({ data: { dayId, practiceOnly, ...setup } });
      if (cancelled.current || !mounted.current) { recording.cancelPreparation(); voice.cancelAudio(); return; }
      session.current = prepared; sessions.current.set(prepared.attemptId, prepared);
      setClient(prepared.client);
      voice.start(prepared.ticket);
    } catch (e) { recording.cancelPreparation(); voice.cancelAudio(); notify.error("Couldn't start practice", e instanceof Error ? e.message : "Try again."); }
    finally { if (mounted.current) setPreparing(false); }
  };
  const restart = async () => {
    const current = session.current;
    // The discarded call's recording may arrive later; it is bound to its own attempt and dropped.
    if (current) discarded.current.add(current.attemptId);
    end();
    session.current = null; retained.current = null;
    setClient(null); setCaptions([]); setElapsed(0); setUsage(null);
    try { if (current) await discardFn({ data: { attemptId: current.attemptId } }); }
    catch (e) { notify.error("Couldn't discard that call", e instanceof Error ? e.message : "Try again."); return; }
    finally { void qc.invalidateQueries({ queryKey: ["voice-practice"] }); }
    if (mounted.current) void start();
  };
  const end = () => { cancelled.current = true; recording.stop(); recording.cancelPreparation(); voice.cancelAudio(); voice.stop(); };
  const submit = useMutation({ mutationFn: () => submitFn({ data: { dayId, attemptId: picked ?? "", note: note.trim() || null, ...(replacing ? { replaceSubmissionId: replaceId } : {}) } }), onSuccess: () => { notify.success(isRelease ? "Release attempt submitted" : "Homework submitted"); setPicked(null); setNote(""); setReplaceId(""); void qc.invalidateQueries({ queryKey: ["my-training"] }); void qc.invalidateQueries({ queryKey: ["voice-practice"] }); }, onError: (e: Error) => notify.error("Couldn't submit attempt", e.message) });

  return <section className="space-y-5" aria-label="AI voice practice">
    <div className="flex flex-wrap items-center justify-between gap-2"><h3 className="flex items-center gap-2 font-semibold"><AudioLines size={18} className="text-primary" /> Vantage AI Sales Coach</h3><Badge tone={recording.recording ? "red" : "neutral"}>{recording.recording ? "Recording both voices" : "Recorded automatically"}</Badge></div>
    <p className="text-sm text-muted-foreground">Start a live roleplay with your AI prospect. Both sides of the conversation are recorded automatically—no separate recorder or upload needed.</p>
    <div className="grid gap-3 sm:grid-cols-3">
      <Field label="Lead type"><Select aria-label="Practice lead type" disabled={active || preparing || saving} value={setup.leadType} onChange={e => setSetup(s => ({ ...s, leadType: e.target.value === "final_expense" ? "final_expense" : "veteran" }))}><option value="veteran">Veteran</option><option value="final_expense">Final Expense</option></Select></Field>
      <Field label="Difficulty"><Select aria-label="Practice difficulty" disabled={active || preparing || saving} value={setup.difficulty} onChange={e => setSetup(s => ({ ...s, difficulty: e.target.value === "beginner" ? "beginner" : e.target.value === "advanced" ? "advanced" : "intermediate" }))}>{practiceOnly ? <><option value="beginner">Beginner · practice only</option><option value="intermediate">Intermediate · practice only</option><option value="advanced">Advanced · practice only</option></> : allowedDifficulties.map(d => <option key={d} value={d}>{d === "beginner" ? "Beginner" : d === "advanced" ? "Advanced" : "Intermediate"} · {isRelease ? "release call" : "official homework"}</option>)}</Select></Field>
      <Field label="Coverage scenario"><Select aria-label="Practice coverage" disabled={active || preparing || saving} value={setup.coverage} onChange={e => setSetup(s => ({ ...s, coverage: e.target.value === "with" ? "with" : e.target.value === "without" ? "without" : "random" }))}><option value="random">Randomized</option><option value="with">If Yes · Has coverage</option><option value="without">If No · No coverage</option></Select></Field>
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3 border-y border-border py-4">
      <div><span className="text-2xl font-semibold tabular-nums">{formatLearningTime(elapsed * 1000)}</span><p role="status" className="text-xs text-muted-foreground">{preparing ? "Preparing practice…" : saving ? "Saving recording…" : voice.status === "connected" ? "Live roleplay" : voice.status === "connecting" ? "Connecting…" : voice.status === "stopping" ? "Finishing call…" : "Ready to practice"}</p></div>
      <div className="flex flex-wrap items-center gap-2"><IconButton label={voice.muted ? "Unmute microphone" : "Mute microphone"} disabled={voice.status !== "connected"} onClick={() => voice.setMuted(!voice.muted)}>{voice.muted ? <MicOff size={17} /> : <Mic size={17} />}</IconButton>{voice.status === "connected" && elapsed < RESTART_WINDOW_SECONDS && <Button variant="ghost" onClick={() => { void restart(); }}><RotateCcw size={15} /> Restart call</Button>}{active || preparing ? <Button variant="destructive" disabled={voice.status === "stopping"} onClick={end}><PhoneOff size={15} /> End call</Button> : <Button variant="primary" disabled={saving || !!retained.current} onClick={() => { void start(); }}><Phone size={15} /> Start roleplay</Button>}</div>
    </div>
    {client && <div ref={clientCard} className="scroll-mt-20"><RoleplayClientDetails client={client} /></div>}
    <p className="text-xs text-muted-foreground">Microphone access is used for your voice and practice recording.</p>
    {voice.playbackBlocked && <Button onClick={voice.resumePlayback}><Play size={15} /> Play prospect audio</Button>}
    {(voice.error || recording.error) && <p role="alert" className="text-sm text-destructive">{voice.error || recording.error}</p>}
    {usage !== null && <p className="text-xs text-muted-foreground">Voice usage: {usage.toFixed(0)} seconds{voice.finalized === false ? " · Final usage unconfirmed" : ""}</p>}
    {!!captions.length && active && <details><summary className="cursor-pointer text-xs text-muted-foreground">Live transcript</summary><div className="mt-2 max-h-48 overflow-y-auto space-y-2 text-sm">{captions.map((c, i) => <p key={i}><span className="font-medium text-primary">{c.speaker}: </span>{c.text}</p>)}</div></details>}
    {saveError && <div className="space-y-2"><p role="alert" className="text-sm text-destructive">{saveError}</p><Button disabled={saving} onClick={() => { if (retained.current) void saveRecording(retained.current, session.current?.attemptId ?? null); }}><RotateCcw size={14} /> Retry saving</Button>{downloadUrl && <a href={downloadUrl} download="vantage-roleplay.webm" className={btnClass("ghost", "sm")}><Download size={14} /> Download recording</a>}</div>}
    {!practiceOnly && <div className="space-y-2 border-t border-border pt-5"><h3 className="font-semibold">04 / {isRelease ? "Submit for release review" : "Submit for homework"}</h3><p className="text-sm text-muted-foreground">Submit up to two {difficultyLabel} recordings: one If Yes (the client has coverage) and one If No (the client has no coverage). Choose the matching coverage scenario before starting each call. Practice as many times as you want and replace either submitted version while it is waiting for review.</p><Badge tone={full ? "amber" : "neutral"}>{pending.length} of 2 versions awaiting review</Badge></div>}
    <PracticeHistory requiredDifficulty={requiredDifficulty} dayId={practiceOnly ? undefined : dayId} practiceOnly={practiceOnly} canSubmit={canSubmit && !practiceOnly} picked={picked} onSelect={setPicked} showHeading={practiceOnly} resetSignal={historyReset} />
    {picked && canSubmit && <div className="space-y-3 rounded-md border border-primary p-4">{!!pending.length && <Field label="Homework version"><Select aria-label="Homework version" value={replaceId} onChange={e => setReplaceId(e.target.value)}><option value="">{full ? "Choose a waiting version to replace" : "Add a second version"}</option>{pending.map((s, i) => <option key={s.id} value={s.id}>Replace version {i + 1} · {new Date(s.created_at).toLocaleString()}</option>)}</Select></Field>}<p className="text-sm text-muted-foreground">{replacing ? "Only this waiting version will be replaced. Your other version stays available for review." : full ? "Two versions are already waiting. Choose one to replace." : "This recording will be sent to your trainer. Unsubmitted attempts stay in your practice history."}</p><Field label="Note for your trainer (optional)"><Textarea rows={2} maxLength={2000} value={note} onChange={e => setNote(e.target.value)} /></Field><Button variant="primary" loading={submit.isPending} disabled={active || saving || (full && !replacing)} onClick={() => submit.mutate()}><Check size={14} /> {replacing ? "Replace this version" : isRelease ? "Submit for release review" : "Submit for homework"}</Button></div>}
  </section>;
}

function PracticeAttempt({ attempt, number, selected, open, onOpen, canSubmit, onSelect, requiredDifficulty, editable, onChanged }: { editable: boolean; onChanged: () => void; requiredDifficulty: string; attempt: Attempt; number: number; selected: boolean; open: boolean; onOpen: () => void; canSubmit: boolean; onSelect: () => void }) {
  const eligible = canSubmitRoleplay({ difficulty: attempt.difficulty, status: attempt.status, reviewStatus: attempt.review?.status ?? null, submissionId: attempt.submission_id, practiceOnly: attempt.practice_only }, requiredDifficulty);
  const issue = roleplaySubmissionIssue({ difficulty: attempt.difficulty, status: attempt.status, reviewStatus: attempt.review?.status ?? null, submissionId: attempt.submission_id, practiceOnly: attempt.practice_only }, requiredDifficulty);
  const labelFn = useServerFn(labelVoicePractice);
  const [renaming, setRenaming] = useState(false);
  const [name, setName] = useState("");
  const label = useMutation({ mutationFn: (change: { starred?: boolean; name?: string }) => labelFn({ data: { attemptId: attempt.id, ...change } }), onSuccess: () => { setRenaming(false); onChanged(); }, onError: (e: Error) => notify.error("Couldn't update this recording", e.message) });
  const kind = attempt.practice_only ? "On demand" : "Daily training";
  const segments = attempt.transcript.map(row => ({ start: row.start, end: row.end, text: row.text, speaker: row.speaker }));
  return <article className={`space-y-3 rounded-md border p-3 ${selected ? "border-primary" : "border-border"}`}>
    <div className="flex flex-wrap items-center justify-between gap-2"><div className="min-w-0 flex-1">{renaming
      ? <form className="flex items-center gap-2" onSubmit={e => { e.preventDefault(); label.mutate({ name: name.trim() }); }}><Input aria-label="Recording name" autoFocus maxLength={80} placeholder={`Attempt ${number}`} value={name} onChange={e => setName(e.target.value)} /><Button size="sm" variant="primary" type="submit" loading={label.isPending}>Save</Button><IconButton label="Cancel rename" onClick={() => setRenaming(false)}><X size={15} /></IconButton></form>
      : <div className="flex items-center gap-1"><h4 className="min-w-0 truncate font-medium">{attempt.custom_name || `Attempt ${number} · ${kind}`}</h4>{editable && <IconButton label="Rename recording" onClick={() => { setName(attempt.custom_name ?? ""); setRenaming(true); }}><Pencil size={14} /></IconButton>}{editable ? <IconButton label={attempt.starred ? "Remove star" : "Star recording"} aria-pressed={attempt.starred} disabled={label.isPending} onClick={() => label.mutate({ starred: !attempt.starred })}><Star size={15} className={attempt.starred ? "fill-primary text-primary" : ""} /></IconButton> : attempt.starred && <Star size={15} aria-label="Starred" className="shrink-0 fill-primary text-primary" />}</div>}<p className="text-xs text-muted-foreground">{attempt.custom_name ? `Attempt ${number} · ${kind} · ` : ""}{new Date(attempt.created_at).toLocaleDateString()} · {attempt.lead_type === "veteran" ? "Veteran" : "Final Expense"} · {attempt.difficulty} · {formatLearningTime(attempt.duration_seconds * 1000)}</p><p className="text-xs text-primary">{attempt.coverage === "with" ? "If Yes · Has coverage" : attempt.coverage === "without" ? "If No · No coverage" : "Randomized coverage"}</p></div><div className="flex flex-wrap items-center justify-end gap-2"><SaleBadge outcome={attempt.review?.sale_outcome} /><Badge tone={attempt.review?.status === "done" ? "gold" : "neutral"}>{attempt.submission_id ? "Submitted" : attempt.review?.status === "done" ? `${attempt.review.overall ?? "—"}/100` : attempt.review?.status === "failed" ? "Analysis failed" : attempt.review?.status === NOT_SCORED ? "Not scored" : attempt.review ? "Analyzing…" : attempt.status === "prepared" ? "Not connected" : attempt.status === "live" ? "Call in progress" : attempt.recordingUrl ? "Practice only" : "Recording not saved"}</Badge></div></div>
    <div className="flex flex-wrap gap-2">{attempt.recordingUrl && <Button size="sm" variant="ghost" onClick={onOpen}><Play size={13} /> {open ? "Close recording" : "Review recording"}</Button>}{attempt.review_id && <Link to="/portal/coach/$id" params={{ id: attempt.review_id }} className={btnClass("ghost", "sm")}>Scorecard</Link>}{attempt.review_id && attempt.review?.status === NOT_SCORED && <ScoreNowButton id={attempt.review_id} onStarted={onChanged} />}{eligible && canSubmit && <Button size="sm" variant={selected ? "primary" : "secondary"} onClick={onSelect}>{selected && <Check size={13} />}{selected ? "Chosen" : "Choose this attempt"}</Button>}</div>
    {open && attempt.recordingUrl && <VantageMedia kind="audio" durationSeconds={attempt.duration_seconds} directSrc={attempt.recordingUrl} segments={segments} fallbackText={attempt.review?.transcript_text} title={`Practice attempt ${number}`} />}
    {attempt.needFeedback && <NeedExplanation feedback={attempt.needFeedback} />}
    {attempt.needCheckPending && editable && <p className="flex items-center gap-2 text-xs text-muted-foreground"><span className="h-3 w-3 animate-spin rounded-full border border-border border-t-primary" aria-hidden /> Checking how this call ended…</p>}
    {attempt.error && <p className="text-xs text-destructive">{attempt.error}</p>}
    {canSubmit && issue && !attempt.submission_id && <p className="text-xs text-muted-foreground">Cannot submit: {issue}</p>}
  </article>;
}

function NeedExplanation({ feedback }: { feedback: NonNullable<Attempt["needFeedback"]> }) {
  return <section aria-label="Why the client hung up" className="space-y-3 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
    <h5 className="font-semibold">The client hung up: their need wasn't identified</h5>
    <div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">What this client needed</p><p>{feedback.clientNeed}</p></div>
    {!!feedback.wentWrong.length && <div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Where it went wrong</p><ul className="list-disc space-y-1 pl-5">{feedback.wentWrong.map((item, i) => <li key={i}>{item}</li>)}</ul></div>}
    {!!feedback.expected.length && <div><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">What was expected</p><ul className="list-disc space-y-1 pl-5">{feedback.expected.map((item, i) => <li key={i}>{item}</li>)}</ul></div>}
  </section>;
}

/** Asks once for the after-call explanation; a failure is retried the next time the history loads. */
function PendingNeedCheck({ id, onDone }: { id: string; onDone: () => void }) {
  const explainFn = useServerFn(explainVoicePracticeNeed);
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    void explainFn({ data: { attemptId: id } }).then(onDone).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);
  return null;
}

function PendingAnalysis({ id, onChange, onSettled }: { id: string; onChange: () => void; onSettled: () => void }) {
  useReviewPolling(id, "queued", onChange, onSettled);
  return null;
}

export function PracticeHistory({ dayId, practiceOnly, canSubmit = false, picked = null, onSelect = () => {}, showHeading = true, profileId, requiredDifficulty = "intermediate", resetSignal = 0 }: { resetSignal?: number; requiredDifficulty?: string; profileId?: string; dayId?: string | undefined; practiceOnly?: boolean | undefined; canSubmit?: boolean; picked?: string | null; onSelect?: (id: string) => void; showHeading?: boolean }) {
  const listFn = useServerFn(listVoicePractice);
  const [page, setPage] = useState(0);
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [starredOnly, setStarredOnly] = useState(false);
  // A new call or saved recording always lands on the first page; staying on an older page would hide it.
  useEffect(() => { setPage(0); setStarredOnly(false); }, [resetSignal]);
  // Analyses seen on any page keep advancing after the visitor pages away, so a recording never waits unscored.
  const [watching, setWatching] = useState<string[]>([]);
  const q = useQuery({ queryKey: ["voice-practice", dayId ?? "all", practiceOnly ?? "all", page, profileId ?? "me", starredOnly], queryFn: () => listFn({ data: { ...(starredOnly ? { starredOnly } : {}), ...(profileId ? { profileId } : {}), ...(dayId ? { dayId } : {}), ...(practiceOnly !== undefined ? { practiceOnly } : {}), page } }) });
  const waiting = (q.data ?? []).flatMap(a => a.review_id && a.review && !reviewSettled(a.review.status) ? [a.review_id] : []).join(",");
  useEffect(() => {
    const ids = waiting ? waiting.split(",") : [];
    if (ids.length) setWatching(w => { const add = ids.filter(id => !w.includes(id)); return add.length ? [...w, ...add] : w; });
  }, [waiting]);
  return <section className="space-y-3 border-t border-border pt-4" aria-label="Practice history">{watching.map(id => <PendingAnalysis key={id} id={id} onChange={() => { void q.refetch(); }} onSettled={() => setWatching(w => w.filter(x => x !== id))} />)}{(q.data ?? []).filter(a => a.needCheckPending).slice(0, 3).map(a => <PendingNeedCheck key={a.id} id={a.id} onDone={() => { void q.refetch(); }} />)}<div className="flex flex-wrap items-center justify-between gap-2">{showHeading ? <h3 className="font-semibold">Practice attempts</h3> : <span />}<Button size="sm" variant={starredOnly ? "primary" : "ghost"} aria-pressed={starredOnly} onClick={() => { setStarredOnly(v => !v); setPage(0); }}><Star size={13} className={starredOnly ? "fill-current" : ""} /> Starred only</Button></div>{q.error ? <Button onClick={() => q.refetch()}>Retry practice history</Button> : q.isLoading ? <p className="text-sm text-muted-foreground">Loading attempts…</p> : !q.data?.length ? <p className="text-sm text-muted-foreground">{starredOnly ? "No starred recordings here yet. Tap the star on a recording to keep it handy." : "No attempts on this page."}</p> : q.data.map((attempt, index) => <PracticeAttempt editable={!profileId} onChanged={() => { void q.refetch(); }} requiredDifficulty={requiredDifficulty} key={attempt.id} attempt={attempt} number={page * 20 + index + 1} selected={picked === attempt.id} open={reviewing === attempt.id} onOpen={() => setReviewing(reviewing === attempt.id ? null : attempt.id)} canSubmit={canSubmit} onSelect={() => onSelect(attempt.id)} />)}<div className="flex items-center gap-3"><Button size="sm" disabled={page === 0} onClick={() => setPage(p => p - 1)}>Previous</Button><span className="text-xs text-muted-foreground">Page {page + 1}</span><Button size="sm" disabled={(q.data?.length ?? 0) < 20} onClick={() => setPage(p => p + 1)}>Next</Button></div></section>;
}
