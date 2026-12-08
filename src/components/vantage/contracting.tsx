import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  advanceContractingRequest,
  createContractingRequest,
  getContractingData,
  saveCarrier,
  setContractStatus, addAgentContract,
  setWritingNumber,
} from "@/lib/contracting.functions";
import {
  CONTRACTING_STAGES,
  NEW_REQUEST_TYPES,
  STAGE_LABEL,
  TYPE_LABEL,
  carrierPortalHref,
  isPriority,
  requiresCarrier,
  type ContractingStage,
  type RequestType,
} from "@/lib/contracting";
import { STALE_DAYS, daysOpen } from "@/lib/contracting-coverage";
import { Badge, Button, EmptyState, Field, FormGrid, Input, Modal, Select, Textarea, notify, type BadgeTone } from "@/components/portal/ui";

export type ContractingData = Awaited<ReturnType<typeof getContractingData>>;
export type ContractingRequest = ContractingData["requests"][number];
export type Carrier = ContractingData["carriers"][number];

export const CONTRACTING_KEY = ["contracting"] as const;

export function useContracting() {
  const fn = useServerFn(getContractingData);
  return useQuery({
    queryKey: CONTRACTING_KEY,
    queryFn: () => fn(),
    staleTime: 0,
    refetchOnWindowFocus: "always",
    refetchInterval: 30_000,
  });
}

export const STAGE_TONE: Record<ContractingStage, BadgeTone> = {
  action_required: "red",
  submitted: "blue",
  processing: "amber",
  approved: "gold",
  completed: "green",
};

export function StageBadge({ stage }: { stage: ContractingStage }) {
  return <Badge tone={STAGE_TONE[stage]} dot>{STAGE_LABEL[stage]}</Badge>;
}

export function lookups(d: ContractingData) {
  const agent = new Map(d.agents.map((a) => [a.id, a]));
  const carrier = new Map(d.carriers.map((c) => [c.id, c]));
  const position = new Map(d.positions.map((p) => [p.key, p]));
  return {
    agentName: (id: string | null) => (id ? agent.get(id)?.name ?? "Agent outside your view" : "—"),
    carrierName: (id: string | null) => (id ? carrier.get(id)?.name ?? "Unknown carrier" : "—"),
    positionName: (profileId: string) => {
      const k = agent.get(profileId)?.position_key;
      const p = k ? position.get(k) : undefined;
      return p ? p.short_code : "Agent";
    },
  };
}

const pct = (n: number | null | undefined) => (n == null ? "—" : `${Number(n)}%`);
export { pct };

function useInvalidate() {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: CONTRACTING_KEY });
}

/** Ticket list used by the Requests tab, Overview priorities and My Contracts. */
export function RequestList({ data, requests, empty, quickAdvance }: { data: ContractingData; requests: ContractingRequest[]; empty: string; quickAdvance?: boolean }) {
  const L = lookups(data);
  const invalidate = useInvalidate();
  const advanceFn = useServerFn(advanceContractingRequest);
  const [confirm, setConfirm] = useState<ContractingRequest | null>(null);
  const nextStage = (st: ContractingStage) => CONTRACTING_STAGES[CONTRACTING_STAGES.indexOf(st) + 1];
  const adv = useMutation({
    mutationFn: (r: ContractingRequest) => { const n = nextStage(r.stage); if (!n) throw new Error("Already completed."); return advanceFn({ data: { id: r.id, stage: n, note: "" } }); },
    onSuccess: () => { invalidate(); notify.success("Request moved forward"); setConfirm(null); },
    onError: (e) => notify.error("Could not move this request", e.message),
  });
  const canMove = (r: ContractingRequest) => data.isAdmin || (data.canManage && r.profile_id !== data.me);
  const [open, setOpen] = useState<ContractingRequest | null>(null);
  if (!requests.length) return <EmptyState title={empty} />;
  return (
    <>
      <ul className="divide-y" style={{ borderColor: "var(--p-border)" }}>
        {requests.map((r) => (
          <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2" style={r.stage !== "completed" && daysOpen(r.created_at) >= STALE_DAYS ? { boxShadow: "inset 3px 0 0 var(--p-gold)" } : undefined}>
            <button
              type="button"
              onClick={() => setOpen(r)}
              className="p-focus grid w-full min-w-0 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-2 py-3 text-left hover:bg-[var(--p-hover)]"
            >
              <span className="min-w-0">
                <span className="block truncate font-medium" style={{ color: "var(--p-text)" }}>
                  {TYPE_LABEL[r.type as RequestType]} · {L.carrierName(r.carrier_id)}
                </span>
                <span className="block truncate text-[13px]" style={{ color: "var(--p-text-3)" }}>
                  {L.agentName(r.profile_id)} · {r.stage === "completed" ? `opened ${new Date(r.created_at).toLocaleDateString()}` : `${daysOpen(r.created_at)} day${daysOpen(r.created_at) === 1 ? "" : "s"} open`}
                  {isPriority(r) && r.stage !== "action_required" ? " · needs attention" : ""}
                </span>
              </span>
              <span className="shrink-0"><StageBadge stage={r.stage} /></span>
            </button>
            {quickAdvance && canMove(r) && r.stage !== "completed" ? (
              <Button size="sm" onClick={() => setConfirm(r)}>Move to next stage</Button>
            ) : <span />}
          </li>
        ))}
      </ul>
      {open && <RequestDetail data={data} request={open} onClose={() => setOpen(null)} />}
      {confirm && (() => { const n = nextStage(confirm.stage); return n ? (
        <Modal title="Move to next stage?" description={`${L.agentName(confirm.profile_id)} · ${L.carrierName(confirm.carrier_id)}`} onClose={() => setConfirm(null)}
          footer={<Button variant="primary" loading={adv.isPending} onClick={() => adv.mutate(confirm)}>Move to {STAGE_LABEL[n]}</Button>}>
          <p style={{ color: "var(--p-text-2)" }}>{STAGE_LABEL[confirm.stage]} → {STAGE_LABEL[n]}{n === "completed" ? ". Completing this request updates the agent's contract record." : ""}</p>
        </Modal>) : null; })()}
    </>
  );
}

function RequestDetail({ data, request, onClose }: { data: ContractingData; request: ContractingRequest; onClose: () => void }) {
  const L = lookups(data);
  const invalidate = useInvalidate();
  const advanceFn = useServerFn(advanceContractingRequest);
  const [stage, setStage] = useState<ContractingStage>(request.stage);
  const [note, setNote] = useState("");
  const events = data.events.filter((e) => e.request_id === request.id);
  const canMove = data.isAdmin || (data.canManage && request.profile_id !== data.me);
  const payload = (request.payload ?? {}) as Record<string, unknown>;
  const m = useMutation({
    mutationFn: () => advanceFn({ data: { id: request.id, stage, note } }),
    onSuccess: () => { invalidate(); notify.success(`Moved to ${STAGE_LABEL[stage]}`); onClose(); },
    onError: (e) => notify.error("Could not move this request", e.message),
  });
  return (
    <Modal
      title={`${TYPE_LABEL[request.type as RequestType]} · ${L.carrierName(request.carrier_id)}`}
      description={`${L.agentName(request.profile_id)} · ${STAGE_LABEL[request.stage]}`}
      onClose={onClose}
      footer={canMove && request.stage !== "completed" ? (
        <Button variant="primary" loading={m.isPending} disabled={stage === request.stage} onClick={() => m.mutate()}>Update stage</Button>
      ) : undefined}
    >
      <div className="space-y-4">
        {request.note && <p style={{ color: "var(--p-text-2)" }}>{request.note}</p>}
        {payload["writing_number"] != null && (
          <p className="text-[14px]" style={{ color: "var(--p-text-2)" }}>Writing # {String(payload["writing_number"])}</p>
        )}
        {canMove && request.stage !== "completed" && (
          <FormGrid>
            <Field label="Move to">
              <Select value={stage} onChange={(e) => setStage(e.target.value as ContractingStage)}>
                {CONTRACTING_STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}
              </Select>
            </Field>
            <Field label="Note (optional)"><Input value={note} onChange={(e) => setNote(e.target.value)} /></Field>
          </FormGrid>
        )}
        {stage === "completed" && request.stage !== "completed" && (
          <p className="text-[13px]" style={{ color: "var(--p-gold)" }}>Completing this request updates the agent's contract record.</p>
        )}
        <div>
          <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide" style={{ color: "var(--p-text-3)" }}>History</p>
          <ol className="space-y-2 text-[14px]">
            {events.map((e) => (
              <li key={e.id} style={{ color: "var(--p-text-2)" }}>
                <span style={{ color: "var(--p-text)" }}>{e.to_stage ? STAGE_LABEL[e.to_stage] : "Update"}</span>
                {" "}· {L.agentName(e.actor_id)} · {new Date(e.created_at).toLocaleString()}
                {e.note ? ` — ${e.note}` : ""}
              </li>
            ))}
          </ol>
        </div>
      </div>
    </Modal>
  );
}

export function NewRequestModal({ data, onClose, forProfile }: { data: ContractingData; onClose: () => void; forProfile?: string }) {
  const invalidate = useInvalidate();
  const fn = useServerFn(createContractingRequest);
  const agentChoices = data.canManage ? data.agents : data.agents.filter((a) => a.id === data.me);
  const [type, setType] = useState<RequestType>("new_appointment");
  const [profile, setProfile] = useState(forProfile ?? (data.canManage ? "" : data.me));
  const [carrier, setCarrier] = useState("");
  const [writing, setWriting] = useState("");
  const [note, setNote] = useState("");
  const m = useMutation({
    mutationFn: () => {
      if (!profile) throw new Error("Choose an agent.");
      if (requiresCarrier(type) && !carrier) throw new Error("Choose a carrier.");
      return fn({ data: { type, profile_id: profile, carrier_id: carrier || null, note, writing_number: writing || null } });
    },
    onSuccess: () => { invalidate(); notify.success("Request opened"); onClose(); },
    onError: (e) => notify.error("Could not open the request", e.message),
  });
  const types = data.canManage ? NEW_REQUEST_TYPES : (["new_appointment", "release", "other"] as const);
  return (
    <Modal title="New contracting request" onClose={onClose} footer={<Button variant="primary" loading={m.isPending} onClick={() => m.mutate()}>Open request</Button>}>
      <FormGrid>
        <Field label="Request type">
          <Select value={type} onChange={(e) => setType(e.target.value as RequestType)}>
            {types.map((t) => <option key={t} value={t}>{TYPE_LABEL[t]}</option>)}
          </Select>
        </Field>
        <Field label="Agent">
          <Select value={profile} onChange={(e) => setProfile(e.target.value)} disabled={!data.canManage}>
            <option value="">Pick an agent…</option>
            {agentChoices.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </Select>
        </Field>
        <Field label="Carrier" required={requiresCarrier(type)}>
          <Select value={carrier} onChange={(e) => setCarrier(e.target.value)}>
            <option value="">Pick a carrier…</option>
            {data.carriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </Select>
        </Field>
        {type === "new_appointment" && data.canManage && (
          <Field label="Writing number"><Input value={writing} onChange={(e) => setWriting(e.target.value)} /></Field>
        )}
      </FormGrid>
      <Field label="Notes" className="mt-3"><Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
    </Modal>
  );
}

type ContactRow = { name: string; role: string; email: string; phone: string };

export function CarrierModal({ carrier, onClose }: { carrier: Carrier | null; onClose: () => void }) {
  const invalidate = useInvalidate();
  const fn = useServerFn(saveCarrier);
  const [name, setName] = useState(carrier?.name ?? "");
  const [status, setStatus] = useState(carrier?.status ?? "active");
  const [advance, setAdvance] = useState(carrier?.advance_structure ?? "");
  const [debt, setDebt] = useState(String(carrier?.carrier_debt ?? 0));
  const [notes, setNotes] = useState(carrier?.notes ?? "");
  const [portalUrl, setPortalUrl] = useState(carrier?.portal_url ?? "");
  const [turnaround, setTurnaround] = useState(carrier?.turnaround ?? "");
  const [payFreq, setPayFreq] = useState(carrier?.pay_frequency ?? "");
  const [supportPhone, setSupportPhone] = useState(carrier?.support_phone ?? "");
  const [contacts, setContacts] = useState<ContactRow[]>(((carrier?.contacts ?? []) as ContactRow[]) || []);
  const m = useMutation({
    mutationFn: () => fn({ data: {
      ...(carrier ? { id: carrier.id } : {}),
      name, status, advance_structure: advance || null,
      carrier_debt: Number(debt) || 0, notes: notes || null, contacts: contacts.filter((c) => c.name || c.email || c.phone),
      portal_url: portalUrl.trim() || null, turnaround: turnaround.trim() || null,
      pay_frequency: payFreq.trim() || null, support_phone: supportPhone.trim() || null,
    } }),
    onSuccess: () => { invalidate(); notify.success("Carrier saved"); onClose(); },
    onError: (e) => notify.error("Could not save the carrier", e.message),
  });
  return (
    <Modal title={carrier ? `Edit ${carrier.name}` : "Add carrier"} onClose={onClose} width={640} footer={<Button variant="primary" loading={m.isPending} onClick={() => m.mutate()}>Save carrier</Button>}>
      <FormGrid>
        <Field label="Carrier name" required><Input value={name} onChange={(e) => setName(e.target.value)} /></Field>
        <Field label="Contract status">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            {["active", "pending", "on_hold", "terminated"].map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
          </Select>
        </Field>
        <Field label="Carrier debt ($)"><Input inputMode="decimal" value={debt} onChange={(e) => setDebt(e.target.value)} /></Field>
      </FormGrid>
      <FormGrid className="mt-3">
        <Field label="Carrier portal link"><Input type="url" value={portalUrl} onChange={(e) => setPortalUrl(e.target.value)} placeholder="aflac.com or https://aflac.com" /></Field>
        <Field label="Support phone"><Input value={supportPhone} onChange={(e) => setSupportPhone(e.target.value)} /></Field>
        <Field label="Turnaround"><Input value={turnaround} onChange={(e) => setTurnaround(e.target.value)} placeholder="e.g. 3–5 days" /></Field>
        <Field label="Pay frequency"><Input value={payFreq} onChange={(e) => setPayFreq(e.target.value)} placeholder="e.g. Weekly" /></Field>
      </FormGrid>
      <Field label="Advance structure" className="mt-3"><Input value={advance} onChange={(e) => setAdvance(e.target.value)} placeholder="e.g. 75% advance, 9 months" /></Field>
      <div className="mt-3 space-y-2">
        <p className="text-[13px] font-medium" style={{ color: "var(--p-text-2)" }}>Carrier contacts</p>
        {contacts.map((c, i) => (
          <div key={i} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {(["name", "role", "email", "phone"] as const).map((k) => (
              <Input key={k} aria-label={`Contact ${k}`} placeholder={k} value={c[k]} onChange={(e) => setContacts(contacts.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))} />
            ))}
          </div>
        ))}
        <Button size="sm" onClick={() => setContacts([...contacts, { name: "", role: "", email: "", phone: "" }])}>Add contact</Button>
      </div>
      <Field label="Notes" className="mt-3"><Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} /></Field>
    </Modal>
  );
}


const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]?.toUpperCase() ?? "").join("");

export function CarrierMark({ name }: { name: string }) {
  return (
    <span aria-hidden className="grid size-10 shrink-0 place-items-center rounded-[10px] text-[14px] font-semibold" style={{ background: "var(--p-gold-soft)", color: "var(--p-gold)" }}>
      {initials(name) || "?"}
    </span>
  );
}

export const contractTone = (s: string): BadgeTone => (s === "appointed" ? "green" : ["released", "terminated"].includes(s) ? "neutral" : "amber");

/** Agent-facing carrier card: status, writing number and portal link. */
export function ContractCard({ carrier, contract, editable = false, writingEditable = editable }: { carrier: Carrier | undefined; contract: ContractingData["contracts"][number]; editable?: boolean; writingEditable?: boolean }) {
  const name = carrier?.name ?? "Unknown carrier";
  const qc = useQueryClient();
  const fn = useServerFn(setWritingNumber);
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(contract.writing_number ?? "");
  const save = useMutation({
    mutationFn: () => fn({ data: { id: contract.id, writing_number: value } }),
    onSuccess: async () => { notify.success("Writing number saved"); setEditing(false); await qc.invalidateQueries(); },
    onError: (e: Error) => notify.error("Could not save writing number", e.message),
  });
  const statusFn = useServerFn(setContractStatus);
  const saveStatus = useMutation({
    mutationFn: (status: "pending" | "appointed" | "released" | "terminated") => statusFn({ data: { id: contract.id, status } }),
    onSuccess: async () => { notify.success("Status updated"); await qc.invalidateQueries({ queryKey: CONTRACTING_KEY }); },
    onError: (e: Error) => notify.error("Could not update status", e.message),
  });
  const missing = contract.status === "appointed" && !contract.writing_number?.trim();
  const carrierOff = !!carrier && carrier.status !== "active";
  const [info, setInfo] = useState(false);
  return (
    <div className="flex flex-col gap-3 rounded-[12px] border p-4" style={{ borderColor: "var(--p-border)", background: "var(--p-panel)" }}>
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
        <CarrierMark name={name} />
        <div className="min-w-0">
          <p className="truncate font-medium" style={{ color: "var(--p-text)" }}>{name}</p>
          {carrier?.status === "on_hold" && <p className="text-[12px]" style={{ color: "var(--p-gold)" }}>Carrier on hold — don't write business here for now</p>}
          {carrier && carrier.status !== "active" && carrier.status !== "on_hold" && <p className="text-[12px]" style={{ color: "var(--p-text-3)" }}>Carrier {carrier.status.replace("_", " ")}</p>}
        </div>
        {carrierOff && contract.status === "appointed" && !editable ? (
          <Badge tone={carrier?.status === "on_hold" ? "amber" : "neutral"}>{carrier!.status.replace("_", " ")}</Badge>
        ) : editable ? (
          <Select aria-label={`Status for ${name}`} value={contract.status} disabled={saveStatus.isPending} onChange={(e) => saveStatus.mutate(e.target.value as "pending" | "appointed" | "released" | "terminated")} className="w-auto">
            {!["pending", "appointed", "released", "terminated"].includes(contract.status) && <option value={contract.status}>{contract.status}</option>}
            <option value="pending">pending</option>
            <option value="appointed">appointed</option>
            <option value="released">released</option>
            <option value="terminated">terminated</option>
          </Select>
        ) : (
          <Badge tone={contractTone(contract.status)}>{contract.status}</Badge>
        )}
      </div>
      {editing ? (
        <div className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2">
          <Input value={value} onChange={(e) => setValue(e.target.value)} placeholder="Writing #" aria-label={`Writing number for ${name}`} />
          <Button variant="primary" onClick={() => save.mutate()} disabled={save.isPending}>Save</Button>
          <Button onClick={() => { setEditing(false); setValue(contract.writing_number ?? ""); }}>Cancel</Button>
        </div>
      ) : missing ? (
        <p className="rounded-[8px] px-3 py-2 text-[13px] font-medium" style={{ background: "var(--p-gold-soft)", color: "var(--p-gold)" }}>Missing writing #</p>
      ) : (
        <p className="text-[13px]" style={{ color: "var(--p-text-2)" }}>Writing # <span style={{ color: "var(--p-text)" }}>{contract.writing_number || "—"}</span></p>
      )}
      {writingEditable && !editing && (
        <button type="button" onClick={() => setEditing(true)} className="self-start text-[13px] font-medium" style={{ color: "var(--p-gold)" }}>
          {contract.writing_number?.trim() ? "Edit writing #" : "Add writing #"}
        </button>
      )}
      <div className="flex flex-wrap gap-4">
        {carrierPortalHref(carrier?.portal_url) && (
          <a href={carrierPortalHref(carrier?.portal_url)!} target="_blank" rel="noreferrer" className="text-[14px] font-medium" style={{ color: "var(--p-gold)" }}>Open carrier portal ↗</a>
        )}
        {carrier && <button type="button" onClick={() => setInfo(true)} className="text-[14px] font-medium" style={{ color: "var(--p-gold)" }}>Carrier info</button>}
      </div>
      {info && carrier && <CarrierInfoModal carrier={carrier} onClose={() => setInfo(false)} />}
    </div>
  );
}

export function CarrierInfoModal({ carrier: c, onClose }: { carrier: Carrier; onClose: () => void }) {
  const contacts = ((c.contacts ?? []) as { name?: string; role?: string; email?: string; phone?: string }[]);
  const row = (label: string, v: React.ReactNode) => (<><dt style={{ color: "var(--p-text-3)" }}>{label}</dt><dd className="min-w-0 break-words" style={{ color: "var(--p-text)" }}>{v || "—"}</dd></>);
  const href = carrierPortalHref(c.portal_url);
  return (
    <Modal title={c.name} description={`Status: ${c.status.replace("_", " ")}`} onClose={onClose}>
      <div className="space-y-4 text-[14px]">
        {c.status === "on_hold" && <p className="rounded-[8px] px-3 py-2 font-medium" style={{ background: "var(--p-gold-soft)", color: "var(--p-gold)" }}>On hold — don't write business here for now.</p>}
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1.5">
          {row("Turnaround", c.turnaround)}
          {row("Pay frequency", c.pay_frequency)}
          {row("Advance", c.advance_structure)}
          {row("Support", c.support_phone ? <a href={`tel:${c.support_phone}`} style={{ color: "var(--p-gold)" }}>{c.support_phone}</a> : null)}
          {row("Portal", href ? <a href={href} target="_blank" rel="noreferrer" style={{ color: "var(--p-gold)" }}>Open carrier portal ↗</a> : null)}
        </dl>
        {contacts.length > 0 && (
          <div>
            <p className="mb-1 text-[12px] font-semibold uppercase tracking-wide" style={{ color: "var(--p-text-3)" }}>Contacts</p>
            <ul className="space-y-1">{contacts.map((x, i) => <li key={i} style={{ color: "var(--p-text)" }}>{[x.name, x.role, x.email, x.phone].filter(Boolean).join(" · ")}</li>)}</ul>
          </div>
        )}
        {c.notes && <p className="whitespace-pre-wrap" style={{ color: "var(--p-text-2)" }}>{c.notes}</p>}
      </div>
    </Modal>
  );
}

export function AddCarrierForm({ profileId, carriers, existing }: { profileId: string; carriers: Carrier[]; existing: string[] }) {
  const qc = useQueryClient();
  const fn = useServerFn(addAgentContract);
  const options = carriers.filter((c) => !existing.includes(c.id));
  const [open, setOpen] = useState(false);
  const [carrier, setCarrier] = useState("");
  const [status, setStatus] = useState<"pending" | "appointed">("appointed");
  const [writing, setWriting] = useState("");
  const save = useMutation({
    mutationFn: () => fn({ data: { profile_id: profileId, carrier_id: carrier, status, writing_number: writing } }),
    onSuccess: async () => { notify.success("Carrier added"); setOpen(false); setCarrier(""); setWriting(""); await qc.invalidateQueries({ queryKey: CONTRACTING_KEY }); },
    onError: (e: Error) => notify.error("Could not add carrier", e.message),
  });
  if (!open) return <Button onClick={() => setOpen(true)} disabled={!options.length}>{options.length ? "Add carrier" : "All carriers added"}</Button>;
  return (
    <div className="grid gap-2 rounded-[12px] border p-3 sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_auto_auto] sm:items-center" style={{ borderColor: "var(--p-border)" }}>
      <Select aria-label="Carrier" value={carrier} onChange={(e) => setCarrier(e.target.value)}>
        <option value="">Pick a carrier…</option>
        {options.map((c) => <option key={c.id} value={c.id}>{c.name}{c.status === "on_hold" ? " (on hold)" : ""}</option>)}
      </Select>
      <Select aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value as "pending" | "appointed")} className="w-auto">
        <option value="appointed">appointed</option>
        <option value="pending">pending</option>
      </Select>
      <Input value={writing} onChange={(e) => setWriting(e.target.value)} placeholder="Writing # (optional)" aria-label="Writing number" />
      <Button variant="primary" onClick={() => save.mutate()} disabled={!carrier || save.isPending}>Save</Button>
      <Button onClick={() => setOpen(false)}>Cancel</Button>
    </div>
  );
}

export function AgentContractsPanel({ profileId }: { profileId: string }) {
  const q = useContracting();
  const d = q.data;
  if (q.isLoading) return <p className="py-4 text-[14px]" style={{ color: "var(--p-text-3)" }}>Loading contracts…</p>;
  if (q.error || !d) return <p className="py-4 text-[14px]" style={{ color: "var(--p-text-3)" }}>Couldn't load contracts.</p>;
  const carriers = new Map(d.carriers.map((c) => [c.id, c]));
  const mine = d.contracts.filter((c) => c.profile_id === profileId);
  const editable = d.canManage && (d.isAdmin || profileId !== d.me);
  return (
    <div className="space-y-4 py-4">
      {mine.length ? (
        <div className="grid gap-3 sm:grid-cols-2">{mine.map((c) => <ContractCard key={c.id} carrier={carriers.get(c.carrier_id)} contract={c} editable={editable} />)}</div>
      ) : <p className="text-[14px]" style={{ color: "var(--p-text-3)" }}>No carrier contracts yet.</p>}
      {editable && <AddCarrierForm profileId={profileId} carriers={d.carriers.filter((c) => c.status !== "terminated")} existing={mine.map((c) => c.carrier_id)} />}
    </div>
  );
}
