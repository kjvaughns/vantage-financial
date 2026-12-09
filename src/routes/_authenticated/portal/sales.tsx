import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Plus } from "lucide-react";
import { PortalShell } from "@/components/vantage/portal-shell";
import { Button, ErrorState, ListSkeleton, MetricCard, MetricRow, PageBody, PageHeader, Panel } from "@/components/portal/ui";
import { LogSaleModal, SaleDetailModal, SalesTable, useSalePolling } from "@/components/vantage/sales";
import { listSales } from "@/lib/sales.functions";

export const Route = createFileRoute("/_authenticated/portal/sales")({
  head: () => ({ meta: [{ title: "My Sales — Vantage Portal" }, { name: "description", content: "Log your sales and call recordings." }, { property: "og:title", content: "My Sales — Vantage Portal" }, { property: "og:description", content: "Log your sales and call recordings." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: MySales,
});

const KEY = ["sales", "mine"];

function MySales() {
  const list = useServerFn(listSales);
  const qc = useQueryClient();
  const q = useQuery({ queryKey: KEY, queryFn: () => list({ data: { scope: "mine" } }) });
  const [logOpen, setLogOpen] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  useSalePolling(q.data?.sales, [KEY]);
  const qcInvalidate = () => { qc.invalidateQueries({ queryKey: KEY }); qc.invalidateQueries({ queryKey: ["sales"] }); };
  const d = q.data;
  const scored = d?.sales.filter((s) => s.score != null) ?? [];
  return (
    <PortalShell>
      <PageBody>
        <PageHeader title="My Sales" description="Log each sale with its call recording. Every call is transcribed and checked against the compliance script."
          actions={<Button variant="primary" onClick={() => setLogOpen(true)} disabled={!d}><Plus className="h-4 w-4" /> Log a sale</Button>} />
        {q.isLoading ? <ListSkeleton /> : q.error ? <ErrorState title="Couldn't load your sales" description={(q.error as Error).message} onRetry={() => q.refetch()} /> : d && (
          <div className="space-y-5">
            <MetricRow>
              <MetricCard label="Sales logged" value={d.sales.length} accent />
              <MetricCard label="Avg script score" value={scored.length ? `${Math.round(scored.reduce((a, s) => a + (s.score ?? 0), 0) / scored.length)}%` : "—"} />
              <MetricCard label="Flagged" value={d.sales.filter((s) => s.review_status === "flagged").length} />
            </MetricRow>
            <Panel><SalesTable rows={d.sales} carriers={new Map(d.carriers.map((c) => [c.id, c.name]))} onOpen={setOpen} /></Panel>
          </div>
        )}
        {logOpen && d && <LogSaleModal carriers={d.carriers} agents={d.agents} me={d.me} onClose={() => setLogOpen(false)} onSaved={qcInvalidate} />}
        {open && <SaleDetailModal id={open} onClose={() => setOpen(null)} invalidate={[KEY]} />}
      </PageBody>
    </PortalShell>
  );
}
