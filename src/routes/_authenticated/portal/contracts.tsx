import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PortalShell } from "@/components/vantage/portal-shell";
import { Button, EmptyState, ErrorState, ListSkeleton, MetricCard, MetricRow, PageBody, PageHeader, Panel } from "@/components/portal/ui";
import { ContractCard, NewRequestModal, RequestList, lookups, useContracting } from "@/components/vantage/contracting";

export const Route = createFileRoute("/_authenticated/portal/contracts")({
  head: () => ({
    meta: [
      { title: "My Contracts — Vantage Portal" },
      { name: "description", content: "Your carrier appointments, writing numbers and contracting requests." },
      { property: "og:title", content: "My Contracts — Vantage Portal" },
      { property: "og:description", content: "Your carrier appointments, writing numbers and contracting requests." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: MyContracts,
});

function MyContracts() {
  const q = useContracting();
  const d = q.data;
  const [open, setOpen] = useState(false);
  return (
    <PortalShell>
      <PageBody>
        <PageHeader title="My Contracts" description="Your carriers, appointment status and writing numbers." actions={d ? <Button variant="primary" onClick={() => setOpen(true)}>Request appointment</Button> : undefined} />
        {q.isLoading ? <ListSkeleton /> : q.error ? <ErrorState title="Couldn't load your contracts" description={q.error.message} onRetry={() => q.refetch()} /> : !d ? null : (() => {
          const L = lookups(d);
          const mine = d.contracts.filter((c) => c.profile_id === d.me);
          const carriers = new Map(d.carriers.map((c) => [c.id, c]));
          const myOpen = d.requests.filter((r) => r.profile_id === d.me && r.stage !== "completed");
          const active = mine.filter((c) => c.status === "appointed");
          return (
            <div className="space-y-5">
              <MetricRow>
                <MetricCard label="Active contracts" value={active.length} accent />
                <MetricCard label="In progress" value={myOpen.length} />
                <MetricCard label="Missing writing #" value={active.filter((c) => !c.writing_number?.trim()).length} />
                <MetricCard label="Position" value={L.positionName(d.me)} />
              </MetricRow>
              {mine.length ? (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {mine.map((c) => <ContractCard key={c.id} carrier={carriers.get(c.carrier_id)} contract={c} />)}
                </div>
              ) : <Panel><EmptyState title="No carrier contracts yet" description="Request an appointment and your upline will take it from there." /></Panel>}
              <Panel title="My requests">
                <RequestList data={d} requests={d.requests.filter((r) => r.profile_id === d.me)} empty="No requests yet" />
              </Panel>
            </div>
          );
        })()}
        {open && d && <NewRequestModal data={d} forProfile={d.me} onClose={() => setOpen(false)} />}
      </PageBody>
    </PortalShell>
  );
}
