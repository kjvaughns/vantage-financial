import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { PortalShell } from "@/components/vantage/portal-shell";
import { Badge, Button, EmptyState, ErrorState, ListSkeleton, PageBody, PageHeader, Panel } from "@/components/portal/ui";
import { NewRequestModal, RequestList, lookups, pct, useContracting } from "@/components/vantage/contracting";

export const Route = createFileRoute("/_authenticated/portal/contracts")({
  head: () => ({
    meta: [
      { title: "My Contracts — Vantage Portal" },
      { name: "description", content: "Your carrier appointments, comp levels and contracting requests." },
      { property: "og:title", content: "My Contracts — Vantage Portal" },
      { property: "og:description", content: "Your carrier appointments, comp levels and contracting requests." },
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
        <PageHeader title="My Contracts" description="Your carriers, appointment status and comp." actions={d ? <Button variant="primary" onClick={() => setOpen(true)}>Request appointment</Button> : undefined} />
        {q.isLoading ? <ListSkeleton /> : q.error ? <ErrorState title="Couldn't load your contracts" description={q.error.message} onRetry={() => q.refetch()} /> : !d ? null : (() => {
          const L = lookups(d);
          const mine = d.contracts.filter((c) => c.profile_id === d.me);
          return (
            <div className="space-y-5">
              <Panel title={`Level: ${L.levelName(d.me)}`}>
                {mine.length ? (
                  <ul className="space-y-2">
                    {mine.map((c) => (
                      <li key={c.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
                        <span className="min-w-0 truncate" style={{ color: "var(--p-text)" }}>{L.carrierName(c.carrier_id)} · {pct(c.comp_pct)}{c.writing_number ? ` · #${c.writing_number}` : ""}</span>
                        <Badge tone={c.status === "appointed" ? "green" : c.status === "released" ? "neutral" : "amber"}>{c.status}</Badge>
                      </li>
                    ))}
                  </ul>
                ) : <EmptyState title="No carrier contracts yet" description="Request an appointment and your upline will take it from there." />}
              </Panel>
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
