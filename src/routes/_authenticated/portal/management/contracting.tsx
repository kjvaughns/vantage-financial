import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PortalShell } from "@/components/vantage/portal-shell";
import { Badge, Button, EmptyState, ErrorState, ListSkeleton, MetricCard, MetricRow, Modal, PageBody, PageHeader, Panel, Select, Tabs } from "@/components/portal/ui";
import { computeCoverage, matchesCoverage, requestBucket, type CoverageFilter, type RequestBucket } from "@/lib/contracting-coverage";
import { CONTRACTING_STAGES, STAGE_LABEL, carrierPortalHref, isPriority, summarize, type ContractingStage } from "@/lib/contracting";
import {
  AddCarrierForm, CarrierMark, CarrierModal, ContractCard, NewRequestModal, RequestList, StageBadge, lookups, useContracting,
  type Carrier, type ContractingData,
} from "@/components/vantage/contracting";

const TABS = ["overview", "coverage", "hierarchy", "carriers", "requests"] as const;
type Tab = (typeof TABS)[number];

export const Route = createFileRoute("/_authenticated/portal/management/contracting")({
  validateSearch: (search: Record<string, unknown>): { tab?: Tab; stage?: string; carrier?: string; filter?: string; bucket?: string } => {
    const tab = search["tab"];
    const out: { tab?: Tab; stage?: string; carrier?: string; filter?: string; bucket?: string } = {};
    if (typeof search["filter"] === "string") out.filter = search["filter"];
    if (typeof search["bucket"] === "string") out.bucket = search["bucket"];
    if (typeof tab === "string" && (TABS as readonly string[]).includes(tab)) out.tab = tab as Tab;
    if (typeof search["stage"] === "string") out.stage = search["stage"];
    if (typeof search["carrier"] === "string") out.carrier = search["carrier"];
    return out;
  },
  head: () => ({
    meta: [
      { title: "Contracting — Vantage Portal" },
      { name: "description", content: "Carrier relationships, agent contracts and contracting requests." },
      { property: "og:title", content: "Contracting — Vantage Portal" },
      { property: "og:description", content: "Carrier relationships, agent contracts and contracting requests." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: ContractingPage,
});

function ContractingPage() {
  const q = useContracting();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const tab: Tab = search.tab ?? "overview";
  const [newReq, setNewReq] = useState(false);
  const d = q.data;
  return (
    <PortalShell>
      <PageBody>
        <PageHeader
          title="Contracting"
          description="Carriers, agent contracts and every open contracting request."
          actions={
            <>
              <Button onClick={() => q.refetch()} loading={q.isFetching}>Refresh</Button>
              {d?.canManage && <Button variant="primary" onClick={() => setNewReq(true)}>New request</Button>}
            </>
          }
        />
        <Tabs
          tabs={[
            { value: "overview", label: "Overview" },
            { value: "coverage", label: "Team Coverage" },
            { value: "hierarchy", label: "Hierarchy" },
            { value: "carriers", label: "Carriers", ...(d ? { count: d.carriers.length } : {}) },
            { value: "requests", label: "Requests", ...(d ? { count: summarize(d.requests).open } : {}) },
          ]}
          value={tab}
          onChange={(v) => navigate({ to: ".", search: (p) => ({ ...p, tab: v }) })}
          className="mb-5"
        />
        {q.isLoading ? <ListSkeleton /> : q.error ? <ErrorState title="Couldn't load contracting" description={q.error.message} onRetry={() => q.refetch()} /> : !d ? null : !d.canManage ? (
          <EmptyState title="Contracting is for leaders and admins" description="Your own carriers are on My Contracts." action={<Link to="/portal/contracts">Open My Contracts</Link>} />
        ) : (
          <>
            {tab === "overview" && <Overview d={d} />}
            {tab === "coverage" && <Coverage d={d} filter={search.filter} />}
            {tab === "hierarchy" && <Hierarchy d={d} />}
            {tab === "carriers" && <Carriers d={d} />}
            {tab === "requests" && <Requests d={d} stage={search.stage} carrier={search.carrier} bucket={search.bucket} />}
          </>
        )}
        {newReq && d && <NewRequestModal data={d} onClose={() => setNewReq(false)} />}
      </PageBody>
    </PortalShell>
  );
}

function Overview({ d }: { d: ContractingData }) {
  const s = summarize(d.requests);
  const L = lookups(d);
  const priority = d.requests.filter((r) => isPriority(r));
  const downline = d.agents.filter((a) => a.id !== d.me).length;
  const outstanding = Object.entries(s.outstandingByCarrier).sort((a, b) => b[1] - a[1]);
  return (
    <div className="space-y-5">
      <MetricRow>
        <MetricCard label={d.isAdmin ? "Active agents" : "Downline agents"} value={downline} />
        <MetricCard label="Carrier relationships" value={d.carriers.filter((c) => c.status === "active").length} />
        <MetricCard label="Open requests" value={s.open} accent />
        <MetricCard label="Needs attention" value={priority.length} />
      </MetricRow>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title="Requests by stage">
          <ul className="space-y-2">
            {CONTRACTING_STAGES.map((st) => (
              <li key={st} className="flex items-center justify-between"><StageBadge stage={st} /><span style={{ color: "var(--p-text)" }}>{s.byStage[st]}</span></li>
            ))}
          </ul>
        </Panel>
        <Panel title="Outstanding by carrier">
          {outstanding.length ? (
            <ul className="space-y-2">
              {outstanding.map(([cid, n]) => (
                <li key={cid} className="flex justify-between"><span style={{ color: "var(--p-text)" }}>{L.carrierName(cid)}</span><span style={{ color: "var(--p-text-2)" }}>{n} outstanding</span></li>
              ))}
            </ul>
          ) : <EmptyState title="Nothing outstanding" />}
        </Panel>
      </div>
      <Panel title="Priority" description="Waiting on action, overdue, or untouched for a week.">
        <RequestList data={d} requests={priority} empty="No priority requests" />
      </Panel>
    </div>
  );
}

function Hierarchy({ d }: { d: ContractingData }) {
  const L = lookups(d);
  const ids = new Set(d.agents.map((a) => a.id));
  const children = useMemo(() => {
    const m: Record<string, ContractingData["agents"]> = {};
    for (const a of d.agents) {
      const key = a.upline_id && ids.has(a.upline_id) && a.upline_id !== a.id ? a.upline_id : "__root";
      (m[key] ??= []).push(a);
    }
    return m;
  }, [d.agents]); // eslint-disable-line react-hooks/exhaustive-deps
  const countDown = (id: string): number => (children[id] ?? []).reduce((n, c) => n + 1 + countDown(c.id), 0);
  const renderNode = (a: ContractingData["agents"][number], depth: number, seen: Set<string>): React.ReactNode => {
    if (seen.has(a.id)) return null;
    seen.add(a.id);
    const contracts = d.contracts.filter((c) => c.profile_id === a.id && c.status === "appointed");
    return (
      <li key={a.id}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3 rounded-[10px] border p-3" style={{ borderColor: "var(--p-border)", marginLeft: Math.min(depth, 6) * 20 }}>
          <div className="min-w-0">
            <p className="truncate font-medium" style={{ color: "var(--p-text)" }}>{a.name}</p>
            <p className="text-[13px]" style={{ color: "var(--p-text-3)" }}>
              NPN {a.npn || "—"} · {L.positionName(a.id)} · Upline {a.upline_id ? L.agentName(a.upline_id) : "—"} · {countDown(a.id)} downline
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {contracts.length ? contracts.map((c) => <Badge key={c.id} tone="neutral">{L.carrierName(c.carrier_id)}{c.writing_number ? ` · #${c.writing_number}` : ""}</Badge>) : <span className="text-[13px]" style={{ color: "var(--p-text-3)" }}>No active carriers</span>}
            </div>
          </div>
          <span />
        </div>
        {(children[a.id] ?? []).length > 0 && <ul className="mt-2 space-y-2">{(children[a.id] ?? []).map((c) => renderNode(c, depth + 1, seen))}</ul>}
      </li>
    );
  };
  const seen = new Set<string>();
  return (
    <Panel title="Hierarchy">
      <ul className="space-y-2">{(children["__root"] ?? []).map((a) => renderNode(a, 0, seen))}</ul>
    </Panel>
  );
}

function Carriers({ d }: { d: ContractingData }) {
  const [edit, setEdit] = useState<Carrier | null | "new">(null);
  return (
    <>
      {d.isAdmin && <div className="mb-4"><Button variant="primary" onClick={() => setEdit("new")}>Add carrier</Button></div>}
      {!d.carriers.length ? <EmptyState title="No carriers yet" description={d.isAdmin ? "Add your first carrier to start tracking contracts." : "An admin hasn't added carriers yet."} /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {d.carriers.map((c) => {
            const appointed = d.contracts.filter((x) => x.carrier_id === c.id && x.status === "appointed").length;
            const main = ((c.contacts ?? []) as { name?: string; phone?: string; email?: string }[])[0];
            const row = (label: string, v: React.ReactNode) => (<><dt style={{ color: "var(--p-text-3)" }}>{label}</dt><dd className="min-w-0 truncate" style={{ color: "var(--p-text)" }}>{v || "—"}</dd></>);
            return (
              <div key={c.id} className="flex flex-col gap-3 rounded-[12px] border p-4" style={{ borderColor: "var(--p-border)", background: "var(--p-panel)" }}>
                <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3">
                  <CarrierMark name={c.name} />
                  <div className="min-w-0">
                    <p className="truncate font-medium" style={{ color: "var(--p-text)" }}>{c.name}</p>
                    <p className="text-[13px]" style={{ color: "var(--p-text-3)" }}>{appointed} contracted agent{appointed === 1 ? "" : "s"}</p>
                  </div>
                  <Badge tone={c.status === "active" ? "green" : "amber"}>{c.status.replace("_", " ")}</Badge>
                </div>
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-[14px]">
                  {row("Turnaround", c.turnaround)}
                  {row("Pay frequency", c.pay_frequency)}
                  {row("Support", c.support_phone)}
                  {row("Contact", main ? [main.name, main.phone || main.email].filter(Boolean).join(" · ") : null)}
                  {row("Carrier debt", `$${Number(c.carrier_debt).toLocaleString()}`)}
                </dl>
                <div className="mt-auto flex flex-wrap gap-3">
                  {carrierPortalHref(c.portal_url) && <a href={carrierPortalHref(c.portal_url)!} target="_blank" rel="noreferrer" className="text-[14px] font-medium" style={{ color: "var(--p-gold)" }}>Carrier portal ↗</a>}
                  <Link to="/portal/management/carriers/$carrierId" params={{ carrierId: c.id }} className="text-[14px] font-medium" style={{ color: "var(--p-gold)" }}>View agents</Link>
                  {d.isAdmin && <button type="button" className="text-[14px]" style={{ color: "var(--p-text-2)" }} onClick={() => setEdit(c)}>Edit</button>}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {edit && <CarrierModal carrier={edit === "new" ? null : edit} onClose={() => setEdit(null)} />}
    </>
  );
}

const BUCKETS: { value: RequestBucket; label: string }[] = [
  { value: "attention", label: "Needs attention" },
  { value: "progress", label: "In progress" },
  { value: "completed", label: "Completed" },
];

function Pills<T extends string>({ items, value, onChange }: { items: { value: T; label: string; count: number }[]; value: T | undefined; onChange: (v: T | undefined) => void }) {
  return (
    <div className="flex flex-wrap gap-2" role="group">
      {items.map((it) => {
        const on = value === it.value;
        return (
          <button key={it.value} type="button" aria-pressed={on} onClick={() => onChange(on ? undefined : it.value)}
            className="p-focus rounded-full border px-3 py-1.5 text-[13px] font-medium"
            style={{ borderColor: on ? "var(--p-gold)" : "var(--p-border)", background: on ? "var(--p-gold-soft)" : "transparent", color: on ? "var(--p-gold)" : "var(--p-text-2)" }}>
            {it.label} <span style={{ color: "var(--p-text-3)" }}>{it.count}</span>
          </button>
        );
      })}
    </div>
  );
}

function Requests({ d, stage, carrier, bucket }: { d: ContractingData; stage: string | undefined; carrier: string | undefined; bucket: string | undefined }) {
  const navigate = Route.useNavigate();
  const [view, setView] = useState<"board" | "list">("list");
  const b = BUCKETS.some((x) => x.value === bucket) ? (bucket as RequestBucket) : undefined;
  const base = d.requests.filter((r) => (!stage || r.stage === stage) && (!carrier || r.carrier_id === carrier));
  const bucketOf = (r: (typeof base)[number]) => requestBucket(r, isPriority(r));
  const filtered = b ? base.filter((r) => bucketOf(r) === b) : base;
  return (
    <>
      <div className="mb-3">
        <Pills items={BUCKETS.map((x) => ({ ...x, count: base.filter((r) => bucketOf(r) === x.value).length }))} value={b}
          onChange={(v) => navigate({ to: ".", search: (p) => ({ ...p, bucket: v }) })} />
      </div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Select aria-label="Filter by stage" value={stage ?? ""} onChange={(e) => navigate({ to: ".", search: (p) => ({ ...p, stage: e.target.value || undefined }) })}>
          <option value="">All stages</option>
          {CONTRACTING_STAGES.map((s) => <option key={s} value={s}>{STAGE_LABEL[s]}</option>)}
        </Select>
        <Select aria-label="Filter by carrier" value={carrier ?? ""} onChange={(e) => navigate({ to: ".", search: (p) => ({ ...p, carrier: e.target.value || undefined }) })}>
          <option value="">All carriers</option>
          {d.carriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </Select>
        <Button size="sm" onClick={() => setView(view === "board" ? "list" : "board")}>{view === "board" ? "List view" : "Board view"}</Button>
      </div>
      {view === "list" ? (
        <Panel><RequestList data={d} requests={filtered} empty="No requests match" quickAdvance /></Panel>
      ) : (
        <div className="grid gap-4 overflow-x-auto lg:grid-cols-5">
          {CONTRACTING_STAGES.map((s: ContractingStage) => (
            <Panel key={s} title={STAGE_LABEL[s]}>
              <RequestList data={d} requests={filtered.filter((r) => r.stage === s)} empty="Empty" />
            </Panel>
          ))}
        </div>
      )}
    </>
  );
}

const COVERAGE_FILTERS: { value: CoverageFilter; label: string }[] = [
  { value: "full", label: "Fully contracted" },
  { value: "missing", label: "Missing carriers" },
  { value: "pending", label: "Pending requests" },
  { value: "writing", label: "Missing writing #" },
];

function Coverage({ d, filter }: { d: ContractingData; filter: string | undefined }) {
  const navigate = Route.useNavigate();
  const L = lookups(d);
  const [openAgent, setOpenAgent] = useState<string | null>(null);
  const activeCarriers = d.carriers.filter((c) => c.status === "active");
  const agents = d.isAdmin ? d.agents : d.agents.filter((a) => a.id !== d.me);
  const rows = useMemo(
    () => computeCoverage(agents.map((a) => a.id), activeCarriers.map((c) => c.id), d.contracts, d.requests),
    [d], // eslint-disable-line react-hooks/exhaustive-deps
  );
  const f = COVERAGE_FILTERS.some((x) => x.value === filter) ? (filter as CoverageFilter) : undefined;
  const shown = rows.filter((r) => matchesCoverage(r, f ?? "all"));
  const agent = new Map(agents.map((a) => [a.id, a]));
  const carriers = new Map(d.carriers.map((c) => [c.id, c]));
  return (
    <div className="space-y-4">
      <Pills items={COVERAGE_FILTERS.map((x) => ({ ...x, count: rows.filter((r) => matchesCoverage(r, x.value)).length }))} value={f}
        onChange={(v) => navigate({ to: ".", search: (p) => ({ ...p, filter: v }) })} />
      {!shown.length ? <EmptyState title={rows.length ? "No agents match this filter" : "No agents in your view yet"} /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {shown.map((r) => {
            const a = agent.get(r.profileId);
            const full = r.total > 0 && r.contracted >= r.total;
            return (
              <button key={r.profileId} type="button" onClick={() => setOpenAgent(r.profileId)}
                className="p-focus flex flex-col gap-3 rounded-[12px] border p-4 text-left hover:bg-[var(--p-hover)]"
                style={{ borderColor: "var(--p-border)", background: "var(--p-panel)" }}>
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium" style={{ color: "var(--p-text)" }}>{a?.name ?? "Agent"}</p>
                    <p className="truncate text-[13px]" style={{ color: "var(--p-text-3)" }}>Upline {a?.upline_id ? L.agentName(a.upline_id) : "—"} · {L.positionName(r.profileId)}</p>
                  </div>
                  <Badge tone={full ? "green" : r.contracted ? "amber" : "red"}>{r.contracted} of {r.total} carriers</Badge>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {r.carrierIds.length ? r.carrierIds.map((cid) => <Badge key={cid} tone="neutral">{carriers.get(cid)?.name ?? "Carrier"}</Badge>)
                    : <span className="text-[13px]" style={{ color: "var(--p-text-3)" }}>No active carriers</span>}
                  {d.contracts.filter((c) => c.profile_id === r.profileId && c.status === "appointed" && carriers.get(c.carrier_id)?.status === "on_hold").map((c) => (
                    <Badge key={c.id} tone="amber">{carriers.get(c.carrier_id)?.name ?? "Carrier"} · on hold</Badge>
                  ))}
                </div>
                {(r.pending > 0 || r.missingWriting > 0) && (
                  <p className="text-[13px]" style={{ color: "var(--p-gold)" }}>
                    {[r.pending ? `${r.pending} open request${r.pending === 1 ? "" : "s"}` : "", r.missingWriting ? `${r.missingWriting} missing writing #` : ""].filter(Boolean).join(" · ")}
                  </p>
                )}
              </button>
            );
          })}
        </div>
      )}
      {openAgent && (
        <Modal title={agent.get(openAgent)?.name ?? "Agent"} description={L.positionName(openAgent)} onClose={() => setOpenAgent(null)} width={760}>
          <div className="space-y-4">
            {(() => { const a = agent.get(openAgent); const pos = d.positions.find((p) => p.key === a?.position_key); const item = (label: string, v: React.ReactNode) => (
              <div className="min-w-0"><dt className="text-[12px] uppercase tracking-wide" style={{ color: "var(--p-text-3)" }}>{label}</dt><dd className="truncate text-[14px]" style={{ color: "var(--p-text)" }}>{v || "—"}</dd></div>);
              return (
                <dl className="grid gap-3 rounded-[10px] border p-3 sm:grid-cols-3" style={{ borderColor: "var(--p-border)" }}>
                  {item("NPN", a?.npn)}
                  {item("Phone", a?.phone ? <a href={`tel:${a.phone}`} style={{ color: "var(--p-gold)" }}>{a.phone}</a> : null)}
                  {item("Email", a?.email ? <a href={`mailto:${a.email}`} style={{ color: "var(--p-gold)" }}>{a.email}</a> : null)}
                  {item("Position", pos?.label ?? "Agent")}
                  {item("Upline", a?.upline_id ? L.agentName(a.upline_id) : null)}
                  <div className="flex items-end">
                    {a?.applicant_id
                      ? <Link to="/portal/applicants/$applicantId" params={{ applicantId: a.applicant_id }} className="text-[14px] font-medium" style={{ color: "var(--p-gold)" }}>Open full profile →</Link>
                      : <Link to="/portal/team/$id" params={{ id: openAgent }} search={{ tab: "courses" }} className="text-[14px] font-medium" style={{ color: "var(--p-gold)" }}>Open full profile →</Link>}
                  </div>
                </dl>
              ); })()}
            {(() => { const mine = d.contracts.filter((c) => c.profile_id === openAgent); return mine.length ? (
              <div className="grid gap-3 sm:grid-cols-2">{mine.map((c) => <ContractCard key={c.id} carrier={carriers.get(c.carrier_id)} contract={c} editable />)}</div>
            ) : <EmptyState title="No carrier contracts yet" />; })()}
            <AddCarrierForm profileId={openAgent} carriers={d.carriers.filter((c) => c.status !== "terminated")} existing={d.contracts.filter((c) => c.profile_id === openAgent).map((c) => c.carrier_id)} />
            <div>
              <p className="mb-2 text-[12px] font-semibold uppercase tracking-wide" style={{ color: "var(--p-text-3)" }}>Open requests</p>
              <RequestList data={d} requests={d.requests.filter((x) => x.profile_id === openAgent && x.stage !== "completed")} empty="No open requests" />
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
