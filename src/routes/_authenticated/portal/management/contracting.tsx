import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PortalShell } from "@/components/vantage/portal-shell";
import { Badge, Button, EmptyState, ErrorState, ListSkeleton, MetricCard, MetricRow, PageBody, PageHeader, Panel, Select, Tabs } from "@/components/portal/ui";
import { CONTRACTING_STAGES, STAGE_LABEL, isPriority, summarize, type ContractingStage } from "@/lib/contracting";
import {
  CarrierModal, LevelChangeModal, LevelsModal, NewRequestModal, RequestList, StageBadge, lookups, pct, useContracting,
  type Carrier, type ContractingData,
} from "@/components/vantage/contracting";

const TABS = ["overview", "hierarchy", "carriers", "requests"] as const;
type Tab = (typeof TABS)[number];

export const Route = createFileRoute("/_authenticated/portal/management/contracting")({
  validateSearch: (search: Record<string, unknown>): { tab?: Tab; stage?: string; carrier?: string } => {
    const tab = search["tab"];
    const out: { tab?: Tab; stage?: string; carrier?: string } = {};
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
          actions={d?.canManage ? <Button variant="primary" onClick={() => setNewReq(true)}>New request</Button> : undefined}
        />
        <Tabs
          tabs={[
            { value: "overview", label: "Overview" },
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
            {tab === "hierarchy" && <Hierarchy d={d} />}
            {tab === "carriers" && <Carriers d={d} />}
            {tab === "requests" && <Requests d={d} stage={search.stage} carrier={search.carrier} />}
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
  const [levelFor, setLevelFor] = useState<string | null>(null);
  const [levelsOpen, setLevelsOpen] = useState(false);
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
              NPN {a.npn || "—"} · Level {L.levelName(a.id)} · Upline {a.upline_id ? L.agentName(a.upline_id) : "—"} · {countDown(a.id)} downline
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {contracts.length ? contracts.map((c) => <Badge key={c.id} tone="neutral">{L.carrierName(c.carrier_id)} {pct(c.comp_pct)}</Badge>) : <span className="text-[13px]" style={{ color: "var(--p-text-3)" }}>No active carriers</span>}
            </div>
          </div>
          {a.id !== d.me || d.isAdmin ? <Button size="sm" onClick={() => setLevelFor(a.id)}>Change level</Button> : <span />}
        </div>
        {(children[a.id] ?? []).length > 0 && <ul className="mt-2 space-y-2">{(children[a.id] ?? []).map((c) => renderNode(c, depth + 1, seen))}</ul>}
      </li>
    );
  };
  const seen = new Set<string>();
  return (
    <Panel title="Hierarchy" actions={d.isAdmin ? <Button size="sm" onClick={() => setLevelsOpen(true)}>Levels & comp</Button> : undefined}>
      <ul className="space-y-2">{(children["__root"] ?? []).map((a) => renderNode(a, 0, seen))}</ul>
      {levelFor && <LevelChangeModal data={d} profileId={levelFor} onClose={() => setLevelFor(null)} />}
      {levelsOpen && <LevelsModal data={d} onClose={() => setLevelsOpen(false)} />}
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
            return (
              <Panel key={c.id} title={c.name} actions={<Badge tone={c.status === "active" ? "green" : "amber"}>{c.status.replace("_", " ")}</Badge>}>
                <dl className="grid grid-cols-2 gap-y-1 text-[14px]">
                  <dt style={{ color: "var(--p-text-3)" }}>Contract level</dt><dd>{pct(c.contract_level_pct)}</dd>
                  <dt style={{ color: "var(--p-text-3)" }}>Appointed agents</dt><dd>{appointed}</dd>
                  <dt style={{ color: "var(--p-text-3)" }}>Carrier debt</dt><dd>${Number(c.carrier_debt).toLocaleString()}</dd>
                  <dt style={{ color: "var(--p-text-3)" }}>Advance</dt><dd className="truncate">{c.advance_structure || "—"}</dd>
                </dl>
                <div className="mt-3 flex gap-2">
                  <Link to="/portal/management/carriers/$carrierId" params={{ carrierId: c.id }} className="text-[14px] font-medium" style={{ color: "var(--p-gold)" }}>View agents</Link>
                  {d.isAdmin && <button type="button" className="text-[14px]" style={{ color: "var(--p-text-2)" }} onClick={() => setEdit(c)}>Edit</button>}
                </div>
              </Panel>
            );
          })}
        </div>
      )}
      {edit && <CarrierModal carrier={edit === "new" ? null : edit} onClose={() => setEdit(null)} />}
    </>
  );
}

function Requests({ d, stage, carrier }: { d: ContractingData; stage: string | undefined; carrier: string | undefined }) {
  const navigate = Route.useNavigate();
  const [view, setView] = useState<"board" | "list">("board");
  const filtered = d.requests.filter((r) => (!stage || r.stage === stage) && (!carrier || r.carrier_id === carrier));
  return (
    <>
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
        <Panel><RequestList data={d} requests={filtered} empty="No requests match" /></Panel>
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
