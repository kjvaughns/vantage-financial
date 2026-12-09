import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { toast } from "sonner";
import { Download } from "lucide-react";
import { PortalShell } from "@/components/vantage/portal-shell";
import { Button, ErrorState, Input, ListSkeleton, MetricCard, MetricRow, PageBody, PageHeader, Panel, SearchField, Select, Tabs, Textarea, Toolbar } from "@/components/portal/ui";
import { SaleDetailModal, SalesTable, useSalePolling } from "@/components/vantage/sales";
import { listChecklist, listSales, saveChecklistItem, type SaleRow } from "@/lib/sales.functions";
import { type ChecklistItem } from "@/lib/sales-compliance";
import { StateCombobox } from "@/components/vantage/state-combobox";

const search = z.object({
  tab: z.string().optional(), q: z.string().optional(), agent: z.string().optional(), state: z.string().optional(), carrier: z.string().optional(),
  band: z.string().optional(), review: z.string().optional(), from: z.string().optional(), to: z.string().optional(),
});

export const Route = createFileRoute("/_authenticated/portal/management/compliance")({
  validateSearch: search,
  head: () => ({ meta: [{ title: "Compliance Vault — Vantage Portal" }, { name: "description", content: "Every recorded sale, transcript and script score." }, { name: "robots", content: "noindex" }] }),
  component: Vault,
});

const KEY = ["sales", "team"];

function Vault() {
  const s = Route.useSearch();
  const nav = Route.useNavigate();
  const set = (patch: Partial<z.infer<typeof search>>) => nav({ to: ".", search: (p) => { const n = { ...p, ...patch }; for (const k of Object.keys(n) as (keyof typeof n)[]) if (!n[k]) delete n[k]; return n; }, replace: true });
  const list = useServerFn(listSales);
  const q = useQuery({ queryKey: KEY, queryFn: () => list({ data: { scope: "team" } }) });
  const [open, setOpen] = useState<string | null>(null);
  useSalePolling(q.data?.sales, [KEY]);
  const d = q.data;
  const carriers = useMemo(() => new Map((d?.carriers ?? []).map((c) => [c.id, c.name])), [d]);
  const agents = useMemo(() => [...new Map((d?.sales ?? []).map((r) => [r.agent_profile_id, r.agent_name])).entries()].sort((a, b) => a[1].localeCompare(b[1])), [d]);
  const rows = (d?.sales ?? []).filter((r) =>
    (!s.q || `${r.client_name} ${r.agent_name}`.toLowerCase().includes(s.q.toLowerCase())) &&
    (!s.agent || r.agent_profile_id === s.agent) && (!s.state || r.client_state === s.state) && (!s.carrier || r.carrier_id === s.carrier) &&
    (!s.band || r.score_band === s.band) && (!s.review || r.review_status === s.review) && (!s.from || r.sold_on >= s.from) && (!s.to || r.sold_on <= s.to));
  const tab = s.tab === "checklist" && d?.admin ? "checklist" : "sales";

  return (
    <PortalShell>
      <PageBody>
        <PageHeader title="Compliance Vault" description="Every logged sale with its recording, transcript and script score."
          actions={tab === "sales" && rows.length ? <Button onClick={() => exportCsv(rows, carriers)}><Download className="h-4 w-4" /> Export CSV</Button> : undefined} />
        {d?.admin && <Tabs value={tab} onChange={(v) => set({ tab: v === "sales" ? undefined : v })} tabs={[{ value: "sales", label: "Sales" }, { value: "checklist", label: "Script checklist" }]} />}
        {q.isLoading ? <ListSkeleton /> : q.error ? <ErrorState title="Couldn't load sales" description={(q.error as Error).message} onRetry={() => q.refetch()} /> : !d ? null : tab === "checklist" ? <ChecklistEditor /> : (
          <div className="mt-4 space-y-5">
            <MetricRow>
              <MetricCard label="Sales shown" value={rows.length} accent />
              <MetricCard label="Compliant" value={rows.filter((r) => r.score_band === "green").length} />
              <MetricCard label="Needs review" value={rows.filter((r) => r.score_band === "amber" || r.score_band === "red").length} />
              <MetricCard label="Flagged" value={rows.filter((r) => r.review_status === "flagged").length} />
            </MetricRow>
            <Toolbar className="flex-wrap">
              <SearchField value={s.q ?? ""} onChange={(v: string) => set({ q: v })} placeholder="Search client or agent" />
              <Select value={s.agent ?? ""} onChange={(e) => set({ agent: e.target.value })}><option value="">All agents</option>{agents.map(([id, n]) => <option key={id} value={id}>{n}</option>)}</Select>
              <StateCombobox value={s.state ?? ""} onChange={(v) => set({ state: v })} allLabel="All states" placeholder="All states" ariaLabel="State" size="sm" className="sm:w-[190px]" />
              <Select value={s.carrier ?? ""} onChange={(e) => set({ carrier: e.target.value })}><option value="">All carriers</option>{d.carriers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
              <Select value={s.band ?? ""} onChange={(e) => set({ band: e.target.value })}><option value="">Any score</option><option value="green">Green</option><option value="amber">Amber</option><option value="red">Red</option></Select>
              <Select value={s.review ?? ""} onChange={(e) => set({ review: e.target.value })}><option value="">Any review</option><option value="new">New</option><option value="reviewed">Reviewed</option><option value="flagged">Flagged</option></Select>
              <Input type="date" aria-label="From date" value={s.from ?? ""} onChange={(e) => set({ from: e.target.value })} className="w-auto" />
              <Input type="date" aria-label="To date" value={s.to ?? ""} onChange={(e) => set({ to: e.target.value })} className="w-auto" />
              {Object.entries(s).some(([k, v]) => k !== "tab" && v) && <Button variant="ghost" size="sm" onClick={() => nav({ to: ".", search: {}, replace: true })}>Clear filters</Button>}
            </Toolbar>
            <Panel><SalesTable rows={rows} carriers={carriers} showAgent onOpen={setOpen} /></Panel>
          </div>
        )}
        {open && <SaleDetailModal id={open} onClose={() => setOpen(null)} invalidate={[KEY]} />}
      </PageBody>
    </PortalShell>
  );
}

function exportCsv(rows: SaleRow[], carriers: Map<string, string>) {
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const head = ["Agent", "Client", "State", "Carrier", "Date sold", "Monthly premium", "Script score", "Score band", "Review", "Drive link"];
  const body = rows.map((r) => [r.agent_name, r.client_name, r.client_state, r.carrier_id ? carriers.get(r.carrier_id) : "", r.sold_on, r.monthly_premium ?? "", r.score ?? "", r.score_band ?? "", r.review_status, r.drive_url ?? ""].map(esc).join(","));
  const blob = new Blob([[head.join(","), ...body].join("\n")], { type: "text/csv" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `compliance-vault-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

function ChecklistEditor() {
  const list = useServerFn(listChecklist);
  const save = useServerFn(saveChecklistItem);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["compliance-checklist"], queryFn: () => list() });
  const m = useMutation({
    mutationFn: (i: Omit<ChecklistItem, "id"> & { id: string | null }) => save({ data: i }),
    onSuccess: () => { toast.success("Checklist saved"); qc.invalidateQueries({ queryKey: ["compliance-checklist"] }); },
    onError: (e: Error) => toast.error(e.message),
  });
  if (q.isLoading) return <ListSkeleton />;
  const items = q.data ?? [];
  return (
    <div className="mt-4 space-y-3">
      <p className="text-sm opacity-75">New calls are checked against the active items. Missing one required item caps a call at Amber; two or more makes it Red.</p>
      {items.map((i) => <ItemRow key={i.id} item={i} onSave={(v) => m.mutate(v)} saving={m.isPending} />)}
      <ItemRow item={{ id: "", label: "", guidance: "", required: true, active: true, sort: (items.at(-1)?.sort ?? 0) + 1 }} onSave={(v) => m.mutate({ ...v, id: null })} saving={m.isPending} isNew />
    </div>
  );
}

function ItemRow({ item, onSave, saving, isNew }: { item: ChecklistItem; onSave: (v: ChecklistItem) => void; saving: boolean; isNew?: boolean }) {
  const [v, setV] = useState(item);
  return (
    <Panel title={isNew ? "Add an item" : undefined}>
      <div className="space-y-2">
        <Input value={v.label} onChange={(e) => setV({ ...v, label: e.target.value })} placeholder="What the agent must say or do" />
        <Textarea rows={2} value={v.guidance} onChange={(e) => setV({ ...v, guidance: e.target.value })} placeholder="How to tell it happened" />
        <div className="flex flex-wrap items-center gap-4 text-sm">
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={v.required} onChange={(e) => setV({ ...v, required: e.target.checked })} /> Required</label>
          <label className="flex items-center gap-1.5"><input type="checkbox" checked={v.active} onChange={(e) => setV({ ...v, active: e.target.checked })} /> Active</label>
          <span className="grow" />
          <Button size="sm" variant="primary" loading={saving} disabled={!v.label.trim()} onClick={() => { onSave(v); if (isNew) setV(item); }}>{isNew ? "Add" : "Save"}</Button>
        </div>
      </div>
    </Panel>
  );
}
