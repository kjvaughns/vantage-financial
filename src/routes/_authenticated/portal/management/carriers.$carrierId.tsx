import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { PortalShell } from "@/components/vantage/portal-shell";
import { Badge, Button, EmptyState, ErrorState, ListSkeleton, PageBody, PageHeader, Panel } from "@/components/portal/ui";
import { CarrierModal, RequestList, lookups, useContracting } from "@/components/vantage/contracting";
import { carrierPortalHref } from "@/lib/contracting";

export const Route = createFileRoute("/_authenticated/portal/management/carriers/$carrierId")({
  head: () => ({
    meta: [
      { title: "Carrier — Vantage Portal" },
      { name: "description", content: "Carrier details and appointed agents." },
      { property: "og:title", content: "Carrier — Vantage Portal" },
      { property: "og:description", content: "Carrier details and appointed agents." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: CarrierPage,
});

type Contact = { name?: string; role?: string; email?: string; phone?: string };

function CarrierPage() {
  const { carrierId } = Route.useParams();
  const q = useContracting();
  const d = q.data;
  const c = d?.carriers.find((x) => x.id === carrierId);
  const [editing, setEditing] = useState(false);
  return (
    <PortalShell>
      <PageBody>
        <Link to="/portal/management/contracting" search={{ tab: "carriers" }} className="mb-3 inline-block text-[14px]" style={{ color: "var(--p-gold)" }}>← Carriers</Link>
        {q.isLoading ? <ListSkeleton /> : q.error ? <ErrorState title="Couldn't load carrier" description={q.error.message} onRetry={() => q.refetch()} /> : !d || !c ? <EmptyState title="Carrier not found" /> : (
          <>
            <PageHeader title={c.name} description={c.advance_structure || "No advance structure recorded"}
              actions={d.isAdmin ? <Button onClick={() => setEditing(true)}>Edit carrier</Button> : undefined} />
            <div className="mb-5 flex flex-wrap gap-x-6 gap-y-1 text-[14px]" style={{ color: "var(--p-text-2)" }}>
              <span>Turnaround: <span style={{ color: "var(--p-text)" }}>{c.turnaround || "—"}</span></span>
              <span>Pay frequency: <span style={{ color: "var(--p-text)" }}>{c.pay_frequency || "—"}</span></span>
              <span>Support: <span style={{ color: "var(--p-text)" }}>{c.support_phone || "—"}</span></span>
              {carrierPortalHref(c.portal_url) && <a href={carrierPortalHref(c.portal_url)!} target="_blank" rel="noreferrer" style={{ color: "var(--p-gold)" }}>Carrier portal ↗</a>}
            </div>
            {editing && <CarrierModal carrier={c} onClose={() => setEditing(false)} />}
            <div className="grid gap-5 lg:grid-cols-2">
              <Panel title="Appointed agents">
                {(() => {
                  const L = lookups(d);
                  const rows = d.contracts.filter((x) => x.carrier_id === c.id);
                  return rows.length ? (
                    <ul className="space-y-2">
                      {rows.map((r) => (
                        <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
                          <span className="truncate">{L.agentName(r.profile_id)}{r.writing_number ? ` · #${r.writing_number}` : ""}</span>
                          <Badge tone={r.status === "appointed" ? "green" : r.status === "released" ? "neutral" : "amber"}>{r.status}</Badge>
                        </li>
                      ))}
                    </ul>
                  ) : <EmptyState title="No agents contracted yet" />;
                })()}
              </Panel>
              <Panel title="Carrier contacts">
                {((c.contacts ?? []) as Contact[]).length ? (
                  <ul className="space-y-2 text-[14px]">
                    {((c.contacts ?? []) as Contact[]).map((x, i) => (
                      <li key={i}><span style={{ color: "var(--p-text)" }}>{x.name}</span>{x.role ? ` · ${x.role}` : ""}{x.email ? ` · ${x.email}` : ""}{x.phone ? ` · ${x.phone}` : ""}</li>
                    ))}
                  </ul>
                ) : <EmptyState title="No contacts recorded" />}
                {c.notes && <p className="mt-3 text-[14px]" style={{ color: "var(--p-text-2)" }}>{c.notes}</p>}
              </Panel>
            </div>
            <Panel title="Requests" className="mt-5"><RequestList data={d} requests={d.requests.filter((r) => r.carrier_id === c.id)} empty="No requests for this carrier" /></Panel>
          </>
        )}
      </PageBody>
    </PortalShell>
  );
}
