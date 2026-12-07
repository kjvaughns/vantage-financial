import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  advanceContractingRequest,
  createContractingRequest,
  getContractingData,
  saveAgencyLevel,
  saveCarrier,
  saveLevelComp,
  setAgentLevel,
} from "@/lib/contracting.functions";
import {
  CONTRACTING_STAGES,
  REQUEST_TYPES,
  STAGE_LABEL,
  TYPE_LABEL,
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
  return useQuery({ queryKey: CONTRACTING_KEY, queryFn: () => fn() });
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
  const level = new Map(d.levels.map((l) => [l.id, l]));
  const agentLevel = new Map(d.agentLevels.map((l) => [l.profile_id, l.agency_level_id]));
  return {
    agentName: (id: string | null) => (id ? agent.get(id)?.name ?? "Agent outside your view" : "—"),
    carrierName: (id: string | null) => (id ? carrier.get(id)?.name ?? "Unknown carrier" : "—"),
    levelName: (profileId: string) => {
      const l = agentLevel.get(profileId);
      return l ? level.get(l)?.name ?? "—" : "Not set";
    },
    agentLevelId: (profileId: string) => agentLevel.get(profileId) ?? null,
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
        {(payload["comp_pct"] != null || payload["writing_number"] != null) && (
          <p className="text-[14px]" style={{ color: "var(--p-text-2)" }}>
            {payload["previous_comp_pct"] != null && <>From {pct(payload["previous_comp_pct"] as number)} </>}
            {payload["comp_pct"] != null && <>Target comp {pct(payload["comp_pct"] as number)} </>}
            {payload["writing_number"] != null && <>· Writing # {String(payload["writing_number"])}</>}
          </p>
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
  const [comp, setComp] = useState("");
  const [writing, setWriting] = useState("");
  const [note, setNote] = useState("");
  const m = useMutation({
    mutationFn: () => {
      if (!profile) throw new Error("Choose an agent.");
      if (requiresCarrier(type) && !carrier) throw new Error("Choose a carrier.");
      return fn({ data: { type, profile_id: profile, carrier_id: carrier || null, note, comp_pct: comp ? Number(comp) : null, writing_number: writing || null } });
    },
    onSuccess: () => { invalidate(); notify.success("Request opened"); onClose(); },
    onError: (e) => notify.error("Could not open the request", e.message),
  });
  const types = data.canManage ? REQUEST_TYPES : (["new_appointment", "release", "other"] as const);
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
        {(type === "new_appointment" || type === "comp_change") && data.canManage && (
          <Field label="Comp % when completed"><Input inputMode="decimal" value={comp} onChange={(e) => setComp(e.target.value)} /></Field>
        )}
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
  const [level, setLevel] = useState(carrier?.contract_level_pct != null ? String(carrier.contract_level_pct) : "");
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
      name, status, contract_level_pct: level ? Number(level) : null, advance_structure: advance || null,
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
        <Field label="Contract level %"><Input inputMode="decimal" value={level} onChange={(e) => setLevel(e.target.value)} /></Field>
        <Field label="Contract status">
          <Select value={status} onChange={(e) => setStatus(e.target.value)}>
            {["active", "pending", "on_hold", "terminated"].map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
          </Select>
        </Field>
        <Field label="Carrier debt ($)"><Input inputMode="decimal" value={debt} onChange={(e) => setDebt(e.target.value)} /></Field>
      </FormGrid>
      <FormGrid className="mt-3">
        <Field label="Carrier portal link"><Input type="url" value={portalUrl} onChange={(e) => setPortalUrl(e.target.value)} placeholder="https://" /></Field>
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

export function LevelsModal({ data, onClose }: { data: ContractingData; onClose: () => void }) {
  const invalidate = useInvalidate();
  const addFn = useServerFn(saveAgencyLevel);
  const compFn = useServerFn(saveLevelComp);
  const [name, setName] = useState("");
  const add = useMutation({
    mutationFn: () => addFn({ data: { name, sort_order: data.levels.length } }),
    onSuccess: () => { invalidate(); setName(""); },
    onError: (e) => notify.error("Could not add the level", e.message),
  });
  const comp = useMutation({
    mutationFn: (v: { carrier_id: string; agency_level_id: string; comp_pct: number }) => compFn({ data: v }),
    onSuccess: () => invalidate(),
    onError: (e) => notify.error("Could not save comp", e.message),
  });
  const compOf = (c: string, l: string) => data.levelComp.find((x) => x.carrier_id === c && x.agency_level_id === l)?.comp_pct;
  return (
    <Modal title="Agency levels & comp by carrier" description="Comp used when a level change opens comp-change requests." onClose={onClose} width={760}>
      <div className="mb-4 flex gap-2">
        <Input placeholder="New level name" value={name} onChange={(e) => setName(e.target.value)} />
        <Button variant="primary" disabled={!name.trim()} loading={add.isPending} onClick={() => add.mutate()}>Add level</Button>
      </div>
      {data.levels.length && data.carriers.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-[14px]">
            <thead><tr><th className="p-2 text-left">Carrier</th>{data.levels.map((l) => <th key={l.id} className="p-2 text-left">{l.name}</th>)}</tr></thead>
            <tbody>
              {data.carriers.map((c) => (
                <tr key={c.id}>
                  <td className="p-2">{c.name}</td>
                  {data.levels.map((l) => (
                    <td key={l.id} className="p-1">
                      <Input
                        aria-label={`${c.name} ${l.name} comp`}
                        className="w-20"
                        defaultValue={compOf(c.id, l.id) ?? ""}
                        onBlur={(e) => { const v = e.target.value; if (v !== "" && Number(v) !== Number(compOf(c.id, l.id))) comp.mutate({ carrier_id: c.id, agency_level_id: l.id, comp_pct: Number(v) }); }}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : <EmptyState title="Add carriers and levels to set comp" />}
    </Modal>
  );
}

export function LevelChangeModal({ data, profileId, onClose }: { data: ContractingData; profileId: string; onClose: () => void }) {
  const L = lookups(data);
  const invalidate = useInvalidate();
  const fn = useServerFn(setAgentLevel);
  const [level, setLevel] = useState(L.agentLevelId(profileId) ?? "");
  const active = useMemo(() => data.contracts.filter((c) => c.profile_id === profileId && c.status === "appointed").length, [data, profileId]);
  const m = useMutation({
    mutationFn: () => fn({ data: { profile_id: profileId, level_id: level } }),
    onSuccess: (r) => { invalidate(); notify.success("Level updated", `${r.requestsOpened} comp-change request${r.requestsOpened === 1 ? "" : "s"} opened`); onClose(); },
    onError: (e) => notify.error("Could not change the level", e.message),
  });
  return (
    <Modal title={`Change level · ${L.agentName(profileId)}`} onClose={onClose} footer={<Button variant="primary" disabled={!level} loading={m.isPending} onClick={() => m.mutate()}>Change level</Button>}>
      <Field label="Agency level">
        <Select value={level} onChange={(e) => setLevel(e.target.value)}>
          <option value="">Pick a level…</option>
          {data.levels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
        </Select>
      </Field>
      <p className="mt-3 text-[14px]" style={{ color: "var(--p-text-2)" }}>
        Comp doesn't change right away. This opens {active} comp-change request{active === 1 ? "" : "s"}, one per active carrier, and each new comp applies when its request is Verified & Completed.
      </p>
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

export const contractTone = (s: string): BadgeTone => (s === "appointed" ? "green" : s === "released" ? "neutral" : "amber");

/** Agent-facing carrier card: comp, status, writing number and portal link. */
export function ContractCard({ carrier, contract }: { carrier: Carrier | undefined; contract: ContractingData["contracts"][number] }) {
  const name = carrier?.name ?? "Unknown carrier";
  const missing = contract.status === "appointed" && !contract.writing_number?.trim();
  return (
    <div className="flex flex-col gap-3 rounded-[12px] border p-4" style={{ borderColor: "var(--p-border)", background: "var(--p-panel)" }}>
      <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
        <CarrierMark name={name} />
        <div className="min-w-0">
          <p className="truncate font-medium" style={{ color: "var(--p-text)" }}>{name}</p>
          <p className="text-[13px]" style={{ color: "var(--p-text-3)" }}>Comp {pct(contract.comp_pct)}</p>
        </div>
        <Badge tone={contractTone(contract.status)}>{contract.status}</Badge>
      </div>
      {missing ? (
        <p className="rounded-[8px] px-3 py-2 text-[13px] font-medium" style={{ background: "var(--p-gold-soft)", color: "var(--p-gold)" }}>Missing writing #</p>
      ) : (
        <p className="text-[13px]" style={{ color: "var(--p-text-2)" }}>Writing # <span style={{ color: "var(--p-text)" }}>{contract.writing_number || "—"}</span></p>
      )}
      {carrier?.portal_url && (
        <a href={carrier.portal_url} target="_blank" rel="noreferrer" className="text-[14px] font-medium" style={{ color: "var(--p-gold)" }}>Open carrier portal ↗</a>
      )}
    </div>
  );
}
