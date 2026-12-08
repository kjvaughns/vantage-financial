import { createFileRoute, Link, Outlet, useLocation } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PortalShell } from "@/components/vantage/portal-shell";
import { listPositions, setPosition } from "@/lib/positions.functions";
import { positionLabel, checklistComplete, type Position } from "@/lib/positions";
import { adminListUsers, adminSetUserRole, adminUpdateProfile, saveAgentLink, deleteAgentLink } from "@/lib/portal.functions";
import { useEffect, useState } from "react";
import {
  PageHeader, PageBody, Toolbar, SearchField, TableWrap, Table, THead, TH, TR, TD,
  Badge, Select, Input, TableSkeleton, ErrorState, EmptyState, notify, Panel,
  Modal, Button, Field, Divider,
} from "@/components/portal/ui";

const DEACTIVATE_MSG =
  "Deactivate this account? They will be signed out of the portal, removed from the recruiter list, and stop receiving emails. Any dialer login will be terminated and Justin notified.";

type LinkRow = { id: string; owner_id: string; label: string; url: string; is_active: boolean };

export const Route = createFileRoute("/_authenticated/portal/admin/users")({
  head: () => ({ meta: [{ title: "Users — Vantage Admin" }, { name: "description", content: "Manage Vantage Financial agents, leaders and contracting assignments." }, { property: "og:title", content: "Users — Vantage Admin" }, { property: "og:description", content: "Manage Vantage Financial agents, leaders and contracting assignments." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: UsersPage,
});

// super_admin is a protected internal owner level and is never selectable here.
// Positions replace agent/leader/manager titles; admin access stays a separate switch.
const ROLES = ["admin"] as const;
type RoleName = (typeof ROLES)[number];

function UsersPage() {
  const pathname = useLocation({ select: (location) => location.pathname });
  const list = useServerFn(adminListUsers);
  const setRole = useServerFn(adminSetUserRole);
  const updateProfile = useServerFn(adminUpdateProfile);
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [posFilter, setPosFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [accessFilter, setAccessFilter] = useState("");

  const listPos = useServerFn(listPositions);
  const positionsQ = useQuery({ queryKey: ["positions"], queryFn: () => listPos() });
  const positions = (positionsQ.data ?? []) as Position[];
  const [promoteFor, setPromoteFor] = useState<any | null>(null);
  const posCell = (u: any) => (
    <button className="p-focus mb-1.5 rounded-full border px-3 py-1 text-[12px] font-medium" style={{ borderColor: "var(--p-gold-line)", color: "var(--p-gold)" }} onClick={() => setPromoteFor(u)}>
      {positions.find((p) => p.key === u.position_key)?.short_code ?? "AG"} · Change position
    </button>
  );
  const usersQ = useQuery({ queryKey: ["admin", "users"], queryFn: () => list() });
  const { data, isLoading } = usersQ;
  const invalidate = () => qc.invalidateQueries({ queryKey: ["admin", "users"] });

  const roleMut = useMutation({
    mutationFn: (v: { user_id: string; role: RoleName; grant: boolean }) => setRole({ data: v }),
    onSuccess: invalidate,
    onError: (error) => notify.error("Could not update that role.", error.message),
  });
  const profileMut = useMutation({
    mutationFn: (v: Record<string, unknown> & { id: string }) => updateProfile({ data: v }),
    onSuccess: () => qc.invalidateQueries(),
    onError: (error) => notify.error("Could not update that user.", error.message),
  });

  const allUsers = data?.users ?? [];
  const agentLinks: LinkRow[] = (data?.agentLinks ?? []) as LinkRow[];
  const uplineUsers = allUsers.filter((candidate: any) =>
    candidate.is_active !== false && candidate.roles.some((role: string) => ["leader", "manager", "admin", "super_admin"].includes(role)),
  );
  const users = allUsers.filter((u: any) => {
    if (posFilter && (u.position_key ?? "agent") !== posFilter) return false;
    if (statusFilter === "active" && u.is_active === false) return false;
    if (statusFilter === "inactive" && u.is_active !== false) return false;
    const admin = u.roles.some((r: string) => r === "admin" || r === "super_admin");
    if (accessFilter === "admin" && !admin) return false;
    if (accessFilter === "team" && !isUpline(u)) return false;
    if (accessFilter === "none" && isUpline(u)) return false;
    if (!q.trim()) return true;
    const n = `${u.first_name ?? ""} ${u.last_name ?? ""} ${u.email ?? ""}`.toLowerCase();
    return n.includes(q.toLowerCase());
  });

  const [manageOwnerId, setManageOwnerId] = useState<string | null>(null);
  const displayName = (id: string | null | undefined) => {
    const p = allUsers.find((row: any) => row.id === id);
    if (!p) return "this upline";
    return [p.first_name, p.last_name].filter(Boolean).join(" ") || p.email || "this upline";
  };
  function isUpline(u: any) { return (
    u.roles.some((role: string) => ["leader", "manager", "admin", "super_admin"].includes(role))); }

  const linkCell = (u: any) => (
    <AgentLinkCell
      user={u}
      links={agentLinks}
      uplineName={displayName(u.contracting_upline_id)}
      canManageSelf={isUpline(u)}
      onAssign={(linkId) => profileMut.mutate({ id: u.id, assigned_agentlink_link_id: linkId })}
      onManage={(ownerId) => setManageOwnerId(ownerId)}
    />
  );

  if (pathname !== "/portal/admin/users" && pathname !== "/portal/admin/users/") return <Outlet />;

  return (
    <PortalShell>
      <PageBody>
        {promoteFor && <PositionModal user={promoteFor} positions={positions} onClose={() => setPromoteFor(null)} />}
        <PageHeader title="Users & positions" description="Give people the right access, assign teams, and turn accounts on or off." />
        <Toolbar className="mb-4">
          <SearchField value={q} onChange={setQ} placeholder="Search name or email…" />
          <Select aria-label="Filter by position" value={posFilter} onChange={(e) => setPosFilter(e.target.value)} className="w-auto">
            <option value="">All positions</option>
            {positions.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
          </Select>
          <Select aria-label="Filter by access" value={accessFilter} onChange={(e) => setAccessFilter(e.target.value)} className="w-auto">
            <option value="">All access</option>
            <option value="admin">Admins</option>
            <option value="team">Sees a team</option>
            <option value="none">Own work only</option>
          </Select>
          <Select aria-label="Filter by status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="w-auto">
            <option value="">Active & inactive</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </Select>
          {(posFilter || accessFilter || statusFilter) && (
            <Button variant="ghost" onClick={() => { setPosFilter(""); setAccessFilter(""); setStatusFilter(""); }}>Clear filters</Button>
          )}
          <div className="ml-auto p-muted">{users.length} user(s)</div>
        </Toolbar>

        {isLoading ? (
          <TableSkeleton rows={6} cols={6} />
        ) : usersQ.isError ? (
          <TableWrap>
            <ErrorState description="We couldn't load users." onRetry={() => usersQ.refetch()} />
          </TableWrap>
        ) : (
          <>
          {/* Phones get stacked cards — a six-column admin table is unusable there. */}
          <div className="flex flex-col gap-2.5 sm:hidden">
            {users.length === 0 && (
              <Panel>
                <EmptyState title="No users match" description="Try a different name or email." />
              </Panel>
            )}
            {users.map((u: any) => (
              <Panel key={u.id}>
                <div className="min-w-0">
                  <Link
                    to="/portal/admin/users/$userId"
                    params={{ userId: u.id }}
                    className="p-card-title truncate hover:underline"
                  >
                    {[u.first_name, u.last_name].filter(Boolean).join(" ") || "—"}
                  </Link>
                  <div className="p-muted truncate">{u.email}</div>
                  {u.roles.includes("super_admin") && (
                    <Badge tone="gold" className="mt-1">Owner</Badge>
                  )}
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {posCell(u)}
                  {ROLES.map((r) => {
                    const on = u.roles.includes(r);
                    return (
                      <button
                        key={r}
                        disabled={roleMut.isPending}
                        onClick={() => roleMut.mutate({ user_id: u.id, role: r, grant: !on })}
                        className="p-focus min-h-[40px] rounded-full border px-3 text-[13px] font-medium capitalize transition"
                        style={
                          on
                            ? { borderColor: "var(--p-gold-line)", background: "var(--p-gold-soft)", color: "var(--p-gold)" }
                            : { borderColor: "var(--p-border)", color: "var(--p-text-3)" }
                        }
                      >
                        {r}
                      </button>
                    );
                  })}
                </div>

                <div className="mt-3">
                  <div className="p-label mb-1">Reports to</div>
                  <Select
                    value={u.parent_user_id ?? ""}
                    onChange={(e) =>
                      profileMut.mutate({ id: u.id, parent_user_id: e.target.value || null })
                    }
                  >
                    <option value="">— none —</option>
                    {uplineUsers
                      .filter((p: any) => p.id !== u.id)
                      .map((p: any) => (
                        <option key={p.id} value={p.id}>
                          {[p.first_name, p.last_name].filter(Boolean).join(" ") || p.email}
                        </option>
                      ))}
                  </Select>
                </div>

                <div className="mt-3">
                  <div className="p-label mb-1">AgentLink assignment</div>
                  {linkCell(u)}
                </div>

                <div className="mt-3 flex flex-col gap-2">
                  <PermToggle
                    label="Invite agents"
                    checked={!!u.can_invite_agents}
                    onChange={(v) => profileMut.mutate({ id: u.id, can_invite_agents: v })}
                  />
                  <PermToggle
                    label="Invite leaders"
                    checked={!!u.can_invite_leaders}
                    onChange={(v) => profileMut.mutate({ id: u.id, can_invite_leaders: v })}
                  />
                  <PermToggle
                    label="Manage resources"
                    checked={!!u.can_manage_resources}
                    onChange={(v) => profileMut.mutate({ id: u.id, can_manage_resources: v })}
                  />
                </div>

                <div className="mt-3">
                  <div className="p-label mb-1">Recruiting link</div>
                  <SlugCell
                    slug={u.recruiting_slug ?? ""}
                    disabled={profileMut.isPending}
                    onSave={(slug) => profileMut.mutate({ id: u.id, recruiting_slug: slug })}
                  />
                  <div className="mt-2">
                    <PermToggle
                      label="Can receive applicants"
                      checked={u.can_receive_applicants !== false}
                      onChange={(v) => profileMut.mutate({ id: u.id, can_receive_applicants: v })}
                    />
                  </div>
                </div>

                <div className="mt-3">
                  <PermToggle
                    label={u.is_active !== false ? "Active" : "Inactive"}
                    checked={u.is_active !== false}
                    onChange={(v) => { if (!v && !window.confirm(DEACTIVATE_MSG)) return; profileMut.mutate({ id: u.id, is_active: v }); }}
                  />
                </div>
              </Panel>
            ))}
          </div>

          <TableWrap className="hidden sm:block">
            <Table className="min-w-[900px]">
              <THead>
                <TH>Name</TH>
                <TH>Position & access</TH>
                <TH>Reports to</TH>
                <TH>Permissions</TH>
                <TH>Recruiting link</TH>
                <TH>Status</TH>
              </THead>
              <tbody>
                {users.map((u: any) => (
                  <TR key={u.id} className="align-top">
                    <TD>
                      <Link
                        to="/portal/admin/users/$userId"
                        params={{ userId: u.id }}
                        className="p-card-title hover:underline"
                      >
                        {[u.first_name, u.last_name].filter(Boolean).join(" ") || "—"}
                      </Link>
                      <div className="p-muted">{u.email}</div>
                      {u.roles.includes("super_admin") && (
                        <Badge tone="gold" className="mt-1">Owner</Badge>
                      )}
                    </TD>
                    <TD>
                      <div className="flex flex-wrap gap-1.5">
                        {posCell(u)}
                        {ROLES.map((r) => {
                          const on = u.roles.includes(r);
                          return (
                            <button
                              key={r}
                              disabled={roleMut.isPending}
                              onClick={() => roleMut.mutate({ user_id: u.id, role: r, grant: !on })}
                              className="p-focus rounded-full border px-2.5 py-1 text-[11.5px] font-medium capitalize transition"
                              style={
                                on
                                  ? { borderColor: "var(--p-gold-line)", background: "var(--p-gold-soft)", color: "var(--p-gold)" }
                                  : { borderColor: "var(--p-border)", color: "var(--p-text-3)" }
                              }
                            >
                              {r}
                            </button>
                          );
                        })}
                      </div>
                    </TD>
                    <TD>
                      <Select
                        className="h-9 w-44 text-[13px]"
                        value={u.parent_user_id ?? ""}
                        onChange={(e) =>
                          profileMut.mutate({ id: u.id, parent_user_id: e.target.value || null })
                        }
                      >
                        <option value="">— none —</option>
                        {uplineUsers
                          .filter((p: any) => p.id !== u.id)
                          .map((p: any) => (
                            <option key={p.id} value={p.id}>
                              {[p.first_name, p.last_name].filter(Boolean).join(" ") || p.email}
                            </option>
                          ))}
                      </Select>
                      <div className="mt-2 w-44">{linkCell(u)}</div>
                    </TD>
                    <TD>
                      <div className="flex flex-col gap-1.5">
                        <PermToggle
                          label="Invite agents"
                          checked={!!u.can_invite_agents}
                          onChange={(v) => profileMut.mutate({ id: u.id, can_invite_agents: v })}
                        />
                        <PermToggle
                          label="Invite leaders"
                          checked={!!u.can_invite_leaders}
                          onChange={(v) => profileMut.mutate({ id: u.id, can_invite_leaders: v })}
                        />
                        <PermToggle
                          label="Manage resources"
                          checked={!!u.can_manage_resources}
                          onChange={(v) => profileMut.mutate({ id: u.id, can_manage_resources: v })}
                        />
                      </div>
                    </TD>
                    <TD>
                      <SlugCell
                        slug={u.recruiting_slug ?? ""}
                        disabled={profileMut.isPending}
                        onSave={(slug) => profileMut.mutate({ id: u.id, recruiting_slug: slug })}
                      />
                      <PermToggle
                        label="Can receive applicants"
                        checked={u.can_receive_applicants !== false}
                        onChange={(v) => profileMut.mutate({ id: u.id, can_receive_applicants: v })}
                      />
                    </TD>
                    <TD>
                      <label className="p-secondary inline-flex items-center gap-2 text-[13px]">
                        <input
                          type="checkbox"
                          checked={u.is_active !== false}
                          onChange={(e) => {
                            if (!e.target.checked && !window.confirm(DEACTIVATE_MSG)) return;
                            profileMut.mutate({ id: u.id, is_active: e.target.checked });
                          }}
                        />
                        {u.is_active !== false ? "Active" : "Inactive"}
                      </label>
                    </TD>
                  </TR>
                ))}
                {users.length === 0 && (
                  <TR>
                    <TD colSpan={6}>
                      <EmptyState title="No users match" description="Try a different name or email." />
                    </TD>
                  </TR>
                )}
              </tbody>
            </Table>
          </TableWrap>
          </>
        )}

        {manageOwnerId && (
          <AgentLinkManagerModal
            ownerId={manageOwnerId}
            ownerName={displayName(manageOwnerId)}
            links={agentLinks.filter((link) => link.owner_id === manageOwnerId)}
            onClose={() => setManageOwnerId(null)}
            onChanged={invalidate}
          />
        )}
      </PageBody>
    </PortalShell>
  );
}

/** Assignment select for an agent, plus a shortcut into their upline's links. */
function AgentLinkCell({
  user,
  links,
  uplineName,
  canManageSelf,
  onAssign,
  onManage,
}: {
  user: any;
  links: LinkRow[];
  uplineName: string;
  canManageSelf: boolean;
  onAssign: (linkId: string | null) => void;
  onManage: (ownerId: string) => void;
}) {
  const parentLinks = links.filter((link) => link.owner_id === user.contracting_upline_id && link.is_active);
  const ownLinks = links.filter((link) => link.owner_id === user.id);
  return (
    <div className="space-y-1.5">
      <Select
        className="h-9 w-full text-[13px]"
        value={user.assigned_agentlink_link_id ?? ""}
        onChange={(e) => onAssign(e.target.value || null)}
        disabled={!user.contracting_upline_id}
      >
        <option value="">{user.contracting_upline_id ? "— not assigned —" : "No upline set"}</option>
        {parentLinks.map((link) => (
          <option key={link.id} value={link.id}>{link.label}</option>
        ))}
      </Select>
      <div className="flex flex-wrap gap-2">
        {user.contracting_upline_id && (
          <button
            type="button"
            onClick={() => onManage(user.contracting_upline_id)}
            className="p-focus text-left text-[12px] font-semibold"
            style={{ color: "var(--p-gold)" }}
          >
            {parentLinks.length ? `Manage ${uplineName}'s links` : `+ Add link for ${uplineName}`}
          </button>
        )}
        {canManageSelf && (
          <button
            type="button"
            onClick={() => onManage(user.id)}
            className="p-focus text-left text-[12px] font-semibold"
            style={{ color: "var(--p-text-2)" }}
          >
            Their own links ({ownLinks.length})
          </button>
        )}
      </div>
    </div>
  );
}

/** Create, edit, and remove contracting links owned by one upline. */
function AgentLinkManagerModal({
  ownerId,
  ownerName,
  links,
  onClose,
  onChanged,
}: {
  ownerId: string;
  ownerName: string;
  links: LinkRow[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const save = useServerFn(saveAgentLink);
  const remove = useServerFn(deleteAgentLink);
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState(false);

  const run = async (fn: () => Promise<unknown>, okMsg: string) => {
    setBusy(true);
    try {
      await fn();
      onChanged();
      notify.success(okMsg);
    } catch {
      notify.error("That didn't save.", "Check the link starts with https:// and try again.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={`Contracting links — ${ownerName}`}
      description="Links you add here belong to this upline. Their downlines can then be assigned one."
      onClose={onClose}
    >
      <div className="space-y-3">
        {links.length === 0 && <p className="p-secondary">No links yet for {ownerName}.</p>}
        {links.map((link) => (
          <LinkEditorRow
            key={link.id}
            link={link}
            busy={busy}
            onSave={(next) => run(() => save({ data: { ...next, owner_id: ownerId } }), "Link saved.")}
            onRemove={() => run(() => remove({ data: { id: link.id, owner_id: ownerId } }), "Link removed.")}
          />
        ))}

        <Divider />
        <Field label="Label"><Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Standard contracting" /></Field>
        <Field label="AgentLink URL"><Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." /></Field>
        <Button
          disabled={busy || !label.trim() || !url.trim()}
          onClick={() =>
            run(
              () => save({ data: { owner_id: ownerId, label: label.trim(), url: url.trim(), is_active: true } }),
              "Link added.",
            ).then(() => {
              setLabel("");
              setUrl("");
            })
          }
        >
          Add link
        </Button>
      </div>
    </Modal>
  );
}

function LinkEditorRow({
  link,
  busy,
  onSave,
  onRemove,
}: {
  link: LinkRow;
  busy: boolean;
  onSave: (next: { id: string; label: string; url: string; is_active: boolean }) => void;
  onRemove: () => void;
}) {
  const [label, setLabel] = useState(link.label);
  const [url, setUrl] = useState(link.url);
  const dirty = label.trim() !== link.label || url.trim() !== link.url;
  return (
    <div className="rounded-lg border p-3" style={{ borderColor: "var(--p-border)" }}>
      <div className="grid gap-2 sm:grid-cols-2">
        <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Label" />
        <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://..." />
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <PermToggle
          label={link.is_active ? "Active" : "Inactive"}
          checked={link.is_active}
          onChange={(v) => onSave({ id: link.id, label: label.trim(), url: url.trim(), is_active: v })}
        />
        {dirty && (
          <button
            type="button"
            disabled={busy}
            onClick={() => onSave({ id: link.id, label: label.trim(), url: url.trim(), is_active: link.is_active })}
            className="p-focus text-[12px] font-semibold disabled:opacity-50"
            style={{ color: "var(--p-gold)" }}
          >
            Save
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={onRemove}
          className="p-focus ml-auto text-[12px] font-semibold disabled:opacity-50"
          style={{ color: "var(--p-danger, #ef4444)" }}
        >
          Remove
        </button>
      </div>
    </div>
  );
}

function PermToggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="p-secondary inline-flex items-center gap-2 text-[12px]">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

function SlugCell({
  slug,
  disabled,
  onSave,
}: {
  slug: string;
  disabled: boolean;
  onSave: (slug: string) => void;
}) {
  const [value, setValue] = useState(slug);
  useEffect(() => setValue(slug), [slug]);
  const dirty = value.trim() !== slug;
  return (
    <div className="flex items-center gap-2">
      <Input
        className="h-9 w-40 text-[13px]"
        value={value}
        placeholder="recruiting-slug"
        disabled={disabled}
        onChange={(e) => setValue(e.target.value)}
      />
      {dirty && value.trim() && (
        <button
          onClick={() => onSave(value.trim().toLowerCase())}
          disabled={disabled}
          className="p-focus text-[12px] font-semibold disabled:opacity-50"
          style={{ color: "var(--p-gold)" }}
        >
          Save
        </button>
      )}
    </div>
  );
}

function PositionModal({ user, positions, onClose }: { user: any; positions: Position[]; onClose: () => void }) {
  const fn = useServerFn(setPosition);
  const qc = useQueryClient();
  const [key, setKey] = useState<string>(user.position_key ?? "agent");
  const [checked, setChecked] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const target = positions.find((p) => p.key === key);
  const name = [user.first_name, user.last_name].filter(Boolean).join(" ") || user.email;
  const save = useMutation({
    mutationFn: () => fn({ data: { profile_id: user.id, position: key, note, checked } }),
    onSuccess: () => { qc.invalidateQueries(); notify.success("Position updated", `${name} is now ${target?.label ?? key}.`); onClose(); },
    onError: (e) => notify.error("Could not change the position", e.message),
  });
  const same = key === (user.position_key ?? "agent");
  return (
    <Modal
      title={`Change position · ${name}`}
      description="Production lives in InsuraCloud. Confirm each requirement before saving."
      onClose={onClose}
      footer={<Button variant="primary" disabled={same || !checklistComplete(target, checked)} loading={save.isPending} onClick={() => save.mutate()}>Save position</Button>}
    >
      <Field label="Position">
        <Select value={key} onChange={(e) => { setKey(e.target.value); setChecked([]); }}>
          {positions.map((p) => <option key={p.key} value={p.key}>{positionLabel(p)}</option>)}
        </Select>
      </Field>
      {target && target.checklist.length > 0 && (
        <div className="mt-3 flex flex-col gap-2">
          <div className="p-label">Requirements</div>
          {target.checklist.map((item) => (
            <label key={item} className="flex items-center gap-2 text-[13px]">
              <input type="checkbox" checked={checked.includes(item)} onChange={(e) => setChecked((c) => e.target.checked ? [...c, item] : c.filter((x) => x !== item))} />
              {item}
            </label>
          ))}
        </div>
      )}
      <Field label="Note (optional)">
        <Input value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>
    </Modal>
  );
}
