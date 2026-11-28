import { UserRound } from "lucide-react";
import { Badge } from "@/components/portal/ui";
import type { RoleplayClient } from "@/lib/roleplay-client";

export function RoleplayClientDetails({ client }: { client: RoleplayClient }) {
  const fields = [
    ["Email", client.email],
    ["Phone", client.phone],
    ["Address", client.address],
    ["City", client.city],
    ["State", client.state],
    ["ZIP", client.zip],
    ["Date of birth", new Date(`${client.dateOfBirth}T12:00:00Z`).toLocaleDateString("en-US", { timeZone: "UTC" })],
  ];
  return <section aria-label="Fictional client details" className="scroll-mt-20 border-y border-border bg-muted/20 px-4 py-4">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><div className="mb-1 flex items-center gap-2 text-xs text-muted-foreground"><UserRound size={14} /> Client details</div><h3 className="text-xl font-semibold">{client.firstName} {client.lastName}</h3><p className="mt-1 text-xs text-muted-foreground">Age {client.age} · {client.gender === "female" ? "Female" : "Male"}</p></div>
      <Badge tone="gold">Fictional client</Badge>
    </div>
    <dl className="mt-4 grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-2">{fields.map(([label, value]) => <div key={label} className={label === "Address" ? "sm:col-span-2" : ""}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 break-words text-sm">{value}</dd></div>)}</dl>
  </section>;
}