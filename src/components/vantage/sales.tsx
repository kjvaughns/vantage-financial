import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CheckCircle2, Download, ExternalLink, TriangleAlert, XCircle, CircleDot } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Badge, Button, EmptyState, Field, FormGrid, Input, Modal, Select, Spinner, Table, TableWrap, TD, TH, THead, TR, Textarea, btnClass, type BadgeTone } from "@/components/portal/ui";
import { VantageMedia, type VantageMediaHandle } from "@/components/media/VantageMedia";
import { createSale, getSale, refreshSale, rescoreSale, reviewSale, type SaleRow } from "@/lib/sales.functions";
import { StateCombobox } from "@/components/vantage/state-combobox";
import { BAND_LABEL, fileExt, saleCarrierOptions, type ScoreBand } from "@/lib/sales-compliance";

const BAND_TONE: Record<string, BadgeTone> = { green: "green", amber: "amber", red: "red" };
const REVIEW_TONE: Record<string, BadgeTone> = { new: "neutral", reviewed: "blue", flagged: "red" };
const REVIEW_LABEL: Record<string, string> = { new: "New", reviewed: "Reviewed", flagged: "Flagged" };
const money = (n: number | null) => (n == null ? "—" : `$${n.toFixed(2)}`);

export function ScorePill({ row }: { row: Pick<SaleRow, "status" | "score" | "score_band"> }) {
  if (row.status === "failed") return <Badge tone="red">Failed</Badge>;
  if (row.status !== "scored" || row.score == null) return <Badge tone="neutral">{row.status === "transcribed" ? "Scoring…" : "Processing…"}</Badge>;
  return <Badge tone={BAND_TONE[row.score_band ?? "red"]} dot>{row.score}% · {BAND_LABEL[(row.score_band ?? "red") as ScoreBand]}</Badge>;
}

export function ReviewPill({ status }: { status: string }) {
  return <Badge tone={REVIEW_TONE[status] ?? "neutral"}>{REVIEW_LABEL[status] ?? status}</Badge>;
}

/** Keep pending sales moving through transcription and scoring while visible. */
export function useSalePolling(rows: Pick<SaleRow, "id" | "status">[] | undefined, keys: unknown[][]) {
  const refresh = useServerFn(refreshSale);
  const qc = useQueryClient();
  const pending = (rows ?? []).filter((r) => r.status === "processing" || r.status === "transcribed").map((r) => r.id).join(",");
  useEffect(() => {
    if (!pending) return;
    let stop = false;
    const tick = async () => {
      for (const id of pending.split(",")) {
        try {
          const r = await refresh({ data: { id } });
          if (r.status !== "processing") keys.forEach((k) => qc.invalidateQueries({ queryKey: k }));
        } catch { /* try again next tick */ }
      }
    };
    const t = setInterval(() => { if (!stop) void tick(); }, 8000);
    void tick();
    return () => { stop = true; clearInterval(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pending]);
}

export function SalesTable({ rows, carriers, showAgent, onOpen }: { rows: SaleRow[]; carriers: Map<string, string>; showAgent?: boolean; onOpen: (id: string) => void }) {
  if (!rows.length) return <EmptyState title="No sales yet" description="Logged sales and their recordings show up here." />;
  return (
    <TableWrap>
      <Table>
        <THead>
          {showAgent && <TH>Agent</TH>}
          <TH>Client</TH><TH>State</TH><TH>Carrier</TH><TH>Date sold</TH><TH>Premium</TH><TH>Script score</TH><TH>Review</TH>
        </THead>
        <tbody>
          {rows.map((r) => (
            <TR key={r.id} onClick={() => onOpen(r.id)} className="cursor-pointer">
              {showAgent && <TD>{r.agent_name}</TD>}
              <TD><span className="font-medium">{r.client_name}</span>{r.call_count > 1 && <span className="ml-1.5 text-xs text-muted-foreground">Call {r.call_index} of {r.call_count}</span>}</TD>
              <TD>{r.client_state}</TD>
              <TD>{r.carrier_id ? carriers.get(r.carrier_id) ?? "—" : "—"}</TD>
              <TD>{r.sold_on}</TD>
              <TD>{money(r.monthly_premium)}</TD>
              <TD><ScorePill row={r} /></TD>
              <TD><ReviewPill status={r.review_status} /></TD>
            </TR>
          ))}
        </tbody>
      </Table>
    </TableWrap>
  );
}

export function LogSaleModal({ carriers, agents = [], me, onClose, onSaved }: { carriers: { id: string; name: string; status: string }[]; agents?: { id: string; name: string }[]; me?: string; onClose: () => void; onSaved: () => void }) {
  const [agentId, setAgentId] = useState(me ?? "");
  const create = useServerFn(createSale);
  const [f, setF] = useState({ client_name: "", client_state: "", sold_on: new Date().toISOString().slice(0, 10), carrier_id: "", monthly_premium: "", notes: "", drive_url: "" });
  const [mode, setMode] = useState<"upload" | "drive">("upload");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));
  const carrierOptions = saleCarrierOptions(carriers);
  const selectedCarrier = carrierOptions.find((c) => c.id === f.carrier_id);

  async function submit() {
    if (!f.client_name.trim() || !f.client_state || !f.sold_on) return toast.error("Add the client name, state and date sold.");
    const links = f.drive_url.split(/\s+/).map((l) => l.trim()).filter(Boolean);
    if (mode === "upload" && !files.length) return toast.error("Choose the call recording to upload.");
    if (mode === "drive" && (!links.length || links.some((l) => !/^https?:\/\//.test(l)))) return toast.error("Paste the Google Drive link to each recording, one per line.");
    setBusy(true);
    try {
      const calls = await prepareCalls(mode, files, links);
      const group = calls.length > 1 ? crypto.randomUUID() : null;
      for (const [i, c] of calls.entries()) {
        await create({ data: {
          client_name: f.client_name, client_state: f.client_state, sold_on: f.sold_on,
          carrier_id: f.carrier_id || null, monthly_premium: f.monthly_premium ? Number(f.monthly_premium) : null,
          notes: f.notes.trim() || null, ...c,
          agent_profile_id: agentId || null,
          call_group_id: group, call_index: i + 1, call_count: calls.length,
        } });
      }
      toast.success(files.length > 1 || f.drive_url.trim().includes("\n") ? "Sale logged — the recordings are being transcribed." : "Sale logged — the recording is being transcribed.");
      onSaved();
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't save the sale.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title="Log a sale" description="Add the sale details and the call recording." onClose={onClose} width={620}
      footer={<><Button onClick={onClose} disabled={busy}>Cancel</Button><Button variant="primary" loading={busy} onClick={submit}>Save sale</Button></>}>
      <FormGrid>
        {agents.length > 1 && (
          <Field label="Agent" required>
            <Select value={agentId} onChange={(e: { target: { value: string } }) => setAgentId(e.target.value)}>
              {agents.map((a) => <option key={a.id} value={a.id}>{a.id === me ? `${a.name} (me)` : a.name}</option>)}
            </Select>
          </Field>
        )}
        <Field label="Client name" required><Input value={f.client_name} onChange={set("client_name")} maxLength={120} /></Field>
        <Field label="Client state" required>
          <StateCombobox value={f.client_state} onChange={(abbr) => setF((p) => ({ ...p, client_state: abbr }))} placeholder="Pick a state…" />
        </Field>
        <Field label="Date sold" required><Input type="date" value={f.sold_on} onChange={set("sold_on")} /></Field>
        <Field label="Carrier">
          <Select value={f.carrier_id} onChange={set("carrier_id")}><option value="">Pick a carrier…</option>{carrierOptions.map((c) => <option key={c.id} value={c.id}>{c.name}{c.onHold ? " (On hold)" : ""}</option>)}</Select>
          {selectedCarrier?.onHold && (
            <div role="alert" className="mt-2 flex items-start gap-2 rounded-lg border p-3 text-sm [background:var(--p-gold-soft)] [border-color:var(--p-gold-line)] [color:var(--p-gold)]">
              <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <p><strong>{selectedCarrier.name} is on hold.</strong> Do not sell new business with this carrier. Please use a different, active carrier instead. You can still log an existing sale here.</p>
            </div>
          )}
        </Field>
        <Field label="Monthly premium"><Input type="number" min={0} step="0.01" value={f.monthly_premium} onChange={set("monthly_premium")} placeholder="0.00" /></Field>
      </FormGrid>
      <div className="mt-4 space-y-3">
        <div className="flex gap-2">
          <Button variant={mode === "upload" ? "primary" : "secondary"} size="sm" onClick={() => setMode("upload")}>Upload file</Button>
          <Button variant={mode === "drive" ? "primary" : "secondary"} size="sm" onClick={() => setMode("drive")}>Google Drive link</Button>
        </div>
        {mode === "upload" ? (
          <Field label="Call recordings" hint="Pick one or more calls with this client — mp3, m4a, wav, mp4 or webm, up to 500 MB each">
            <Input type="file" multiple accept="audio/*,video/*" onChange={(e) => setFiles(Array.from((e.target as HTMLInputElement).files ?? []))} />
            {files.length > 1 && <p className="mt-1 text-xs text-muted-foreground">{files.length} calls selected — they're scored together as one sale.</p>}
          </Field>
        ) : (
          <Field label="Google Drive links" hint='One link per line for each call. Share each file as "Anyone with the link". We save a copy so it stays available.'>
            <Textarea rows={3} value={f.drive_url} onChange={set("drive_url")} placeholder="https://drive.google.com/file/d/…" />
          </Field>
        )}
        <Field label="Notes"><Textarea rows={3} value={f.notes} onChange={set("notes")} maxLength={2000} /></Field>
      </div>
    </Modal>
  );
}

type PreparedCall = { storage_path: string | null; drive_url: string | null; mime_type: string | null };

async function prepareCalls(mode: "upload" | "drive", files: File[], links: string[]): Promise<PreparedCall[]> {
  if (mode === "drive") return links.map((l) => ({ storage_path: null, drive_url: l, mime_type: null }));
  const { data: u } = await supabase.auth.getUser();
  if (!u.user) throw new Error("Please sign in again.");
  const calls: PreparedCall[] = [];
  for (const file of files) {
    const storage_path = `${u.user.id}/${crypto.randomUUID()}.${fileExt(file.name, file.type)}`;
    const { error } = await supabase.storage.from("sales-recordings").upload(storage_path, file, { contentType: file.type || undefined });
    if (error) throw new Error(error.message.includes("size") ? `${file.name} is too large (500 MB max).` : `Upload failed: ${error.message}`);
    calls.push({ storage_path, drive_url: null, mime_type: file.type || null });
  }
  return calls;
}

/** Adds more recordings to a sale that's already posted; the whole sale is then re-scored across every call. */
function AddCallsModal({ sale, onClose, onSaved }: { sale: { id: string; client_name: string; client_state: string; sold_on: string }; onClose: () => void; onSaved: () => void }) {
  const create = useServerFn(createSale);
  const [mode, setMode] = useState<"upload" | "drive">("upload");
  const [files, setFiles] = useState<File[]>([]);
  const [linkText, setLinkText] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit() {
    const links = linkText.split(/\s+/).map((l) => l.trim()).filter(Boolean);
    if (mode === "upload" && !files.length) return toast.error("Choose the call recording to upload.");
    if (mode === "drive" && (!links.length || links.some((l) => !/^https?:\/\//.test(l)))) return toast.error("Paste the Google Drive link to each recording, one per line.");
    setBusy(true);
    try {
      for (const c of await prepareCalls(mode, files, links)) {
        await create({ data: { client_name: sale.client_name, client_state: sale.client_state, sold_on: sale.sold_on, carrier_id: null, monthly_premium: null, notes: null, ...c, add_to_sale_id: sale.id } });
      }
      toast.success("Recording added — the sale will be re-scored across all its calls.");
      onSaved();
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't add the recording.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title="Add a recording" description={`Add another call with ${sale.client_name}. Anything missed on an earlier call, like solidification, counts once it's on any call.`} onClose={onClose} width={560}
      footer={<><Button onClick={onClose} disabled={busy}>Cancel</Button><Button variant="primary" loading={busy} onClick={submit}>Add recording</Button></>}>
      <div className="space-y-3">
        <div className="flex gap-2">
          <Button variant={mode === "upload" ? "primary" : "secondary"} size="sm" onClick={() => setMode("upload")}>Upload file</Button>
          <Button variant={mode === "drive" ? "primary" : "secondary"} size="sm" onClick={() => setMode("drive")}>Google Drive link</Button>
        </div>
        {mode === "upload" ? (
          <Field label="Call recordings" hint="mp3, m4a, wav, mp4 or webm, up to 500 MB each">
            <Input type="file" multiple accept="audio/*,video/*" onChange={(e) => setFiles(Array.from((e.target as HTMLInputElement).files ?? []))} />
          </Field>
        ) : (
          <Field label="Google Drive links" hint='One link per line. Share each file as "Anyone with the link".'>
            <Textarea rows={3} value={linkText} onChange={(e) => setLinkText(e.target.value)} placeholder="https://drive.google.com/file/d/…" />
          </Field>
        )}
      </div>
    </Modal>
  );
}

export function SaleDetailModal({ id, onClose, invalidate }: { id: string; onClose: () => void; invalidate: unknown[][] }) {
  const get = useServerFn(getSale);
  const review = useServerFn(reviewSale);
  const rescore = useServerFn(rescoreSale);
  const qc = useQueryClient();
  const player = useRef<VantageMediaHandle>(null);
  const q = useQuery({ queryKey: ["sale", id], queryFn: () => get({ data: { id } }) });
  const s = q.data?.sale;
  useSalePolling(s ? [s] : undefined, [["sale", id], ...invalidate]);
  const [note, setNote] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const refreshAll = () => [["sale", id], ...invalidate].forEach((k) => qc.invalidateQueries({ queryKey: k }));
  const rev = useMutation({
    mutationFn: (status: "new" | "reviewed" | "flagged") => review({ data: { id, review_status: status, review_note: (note ?? s?.review_note ?? "").trim() || null } }),
    onSuccess: () => { toast.success("Review saved"); refreshAll(); },
    onError: (e: Error) => toast.error(e.message),
  });
  const re = useMutation({ mutationFn: () => rescore({ data: { id } }), onSuccess: refreshAll, onError: (e: Error) => toast.error(e.message) });

  return (
    <Modal title={s ? `${s.client_name} · ${s.client_state}${s.call_count > 1 ? ` · Call ${s.call_index} of ${s.call_count}` : ""}` : "Sale"} description={s ? `${s.agent_name} · sold ${s.sold_on}${s.carrier_name ? ` · ${s.carrier_name}` : ""}${s.monthly_premium != null ? ` · ${money(s.monthly_premium)}/mo` : ""}` : undefined} onClose={onClose} width={880}>
      {q.isLoading ? <div className="flex justify-center py-10"><Spinner /></div> : q.error ? <p className="text-sm">{(q.error as Error).message}</p> : !s ? null : (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center gap-2">
            <ScorePill row={s} />
            <ReviewPill status={s.review_status} />
            <span className="grow" />
            <Button size="sm" onClick={() => setAdding(true)}>Add recording</Button>
            {s.drive_url && <a href={s.drive_url} target="_blank" rel="noreferrer" className={btnClass("secondary", "sm")}><ExternalLink className="h-3.5 w-3.5" /> Drive link</a>}
            {q.data?.downloadUrl && <a href={q.data.downloadUrl} className={btnClass("primary", "sm")}><Download className="h-3.5 w-3.5" /> Download</a>}
          </div>
          {s.status_error && <p className="text-sm" style={{ color: "var(--p-red, #e5484d)" }}>{s.status_error}</p>}
          <VantageMedia ref={player} directSrc={q.data?.playUrl} url={q.data?.playUrl ? null : s.drive_url} kind={/video/.test(s.mime_type ?? "") ? "video" : "audio"} title={s.client_name} segments={s.transcript_segments} fallbackText={s.transcript_text} transcriptHeight={240} />
          <div>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wide">Script meter</h3>
              {q.data?.canReview && s.transcript_text && <Button size="sm" variant="ghost" loading={re.isPending} onClick={() => re.mutate()}>Re-score</Button>}
            </div>
            {s.score != null && <Meter score={s.score} band={(s.score_band ?? "red") as ScoreBand} />}
            {s.compliance_summary && <p className="mt-3 text-sm opacity-80">{s.compliance_summary}</p>}
            {s.compliance_results ? (
              <ul className="mt-3 space-y-2">
                {s.compliance_results.map((r) => (
                  <li key={r.item_id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-2 rounded-[8px] border p-2.5" style={{ borderColor: "var(--p-border)" }}>
                    {r.met ? <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-500" /> : r.partial ? <CircleDot aria-label="Partly done" className="mt-0.5 h-4 w-4 text-orange-500" /> : <XCircle className="mt-0.5 h-4 w-4 text-red-500" />}
                    <div className="min-w-0">
                      <div className="text-sm font-medium">{r.label}{r.required && <span className="ml-1.5 text-xs opacity-60">required</span>}</div>
                      {r.evidence && <div className="text-xs opacity-70">{r.evidence}</div>}
                    </div>
                    {(r.met || r.partial) && r.timestamp_ms != null && (
                      <button className={btnClass("ghost", "sm")} onClick={() => player.current?.seek(r.timestamp_ms!)}>
                        {Math.floor(r.timestamp_ms / 60000)}:{String(Math.floor((r.timestamp_ms % 60000) / 1000)).padStart(2, "0")}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm opacity-70">The script meter appears once the call is transcribed and checked.</p>}
          </div>
          {s.notes && <div><h3 className="mb-1 text-sm font-semibold uppercase tracking-wide">Notes</h3><p className="whitespace-pre-wrap text-sm">{s.notes}</p></div>}
          {q.data?.canReview ? (
            <div className="space-y-2 border-t pt-4" style={{ borderColor: "var(--p-border)" }}>
              <h3 className="text-sm font-semibold uppercase tracking-wide">Compliance review</h3>
              <Textarea rows={2} placeholder="Review note (optional)" value={note ?? s.review_note ?? ""} onChange={(e) => setNote(e.target.value)} />
              <div className="flex flex-wrap gap-2">
                <Button variant="primary" size="sm" loading={rev.isPending} onClick={() => rev.mutate("reviewed")}>Mark reviewed</Button>
                <Button size="sm" loading={rev.isPending} onClick={() => rev.mutate("flagged")}>Flag</Button>
                {s.review_status !== "new" && <Button size="sm" variant="ghost" onClick={() => rev.mutate("new")}>Reset</Button>}
              </div>
              {s.reviewer_name && <p className="text-xs opacity-60">Last reviewed by {s.reviewer_name}{s.reviewed_at ? ` on ${new Date(s.reviewed_at).toLocaleDateString()}` : ""}</p>}
            </div>
          ) : s.review_note ? <p className="text-sm"><b>Reviewer note:</b> {s.review_note}</p> : null}
        </div>
      )}
      {adding && s && <AddCallsModal sale={s} onClose={() => setAdding(false)} onSaved={() => { refreshAll(); qc.invalidateQueries({ queryKey: ["sales"] }); }} />}
    </Modal>
  );
}

function Meter({ score, band }: { score: number; band: ScoreBand }) {
  const color = band === "green" ? "#22a06b" : band === "amber" ? "#d4a017" : "#e5484d";
  return (
    <div className="flex items-center gap-3">
      <div className="h-3 grow overflow-hidden rounded-full" style={{ background: "var(--p-hover)" }}>
        <div className="h-full rounded-full transition-all" style={{ width: `${score}%`, background: color }} />
      </div>
      <span className="w-28 shrink-0 text-right text-sm font-semibold" style={{ color }}>{score}% · {BAND_LABEL[band]}</span>
    </div>
  );
}
