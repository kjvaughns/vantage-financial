import { interviewTextKind } from "@/lib/interview-text";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useRef, useState } from "react";
import { z } from "zod";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Download, Mail, MessageSquare, Phone, Plus } from "lucide-react";
import { PortalShell } from "@/components/vantage/portal-shell";
import { ApplicantRecord } from "@/components/vantage/applicant-record";
import { ExamBadges } from "@/components/vantage/exam-badges";
import { listApplicants, listReferrerOptions, updateApplicant, updateApplicantStage } from "@/lib/portal.functions";
import { AssignContractingLinkModal } from "@/components/vantage/assign-contracting-link-modal";
import { AddApplicantModal } from "@/components/vantage/add-applicant-modal";
import { PossibleDuplicatesPanel } from "@/components/vantage/possible-duplicates";

import { RecruitingLinkCard } from "@/components/vantage/recruiting-link-card";
import { onboardingProgress } from "@/lib/onboarding";
import { formatPhone } from "@/lib/phone";
import { instagramLabel, instagramUrl } from "@/lib/instagram";

import { isLicensedApplicant } from "@/lib/applicant-license";
import {
  SUMMARY_CHIPS,
  SUMMARY_CHIP_LABELS,
  applicantsCsv,
  bulkMoveNeedsConfirm,
  daysBetween,
  matchesChip,
  sortApplicants,
  PRIORITIES,
  PRIORITY_LABELS,
  priorityOf,
  stageAgingTone,
  type SortKey,
  type SummaryChip,
} from "@/lib/applicant-pipeline";
import { isClosedRecruitingStatus, recruitingStatusLabel, recruitingStatusTone } from "@/lib/recruiting";
import {
  PageHeader,
  PageBody,
  Panel,
  Button,
  IconButton,
  Toolbar,
  ToolbarSpacer,
  SegmentedControl,
  Badge,
  TableWrap,
  Table,
  THead,
  TH,
  TR,
  TD,
  EmptyState,
  ErrorState,
  SearchField,
  Select,
  Skeleton,
  TableSkeleton,
  ListSkeleton,
  notify,
} from "@/components/portal/ui";

const searchSchema = z.object({
  text: z.string().optional(),
  tab: z.enum(["list", "pipeline"]).optional(),
  open: z.string().uuid().optional(),
  type: z.enum(["agent", "builder", "owner"]).optional(),
  referrer: z.string().uuid().optional(),
  sort: z.enum(["applied", "active", "follow_up", "recruiter", "priority"]).optional().catch(undefined),
  dir: z.enum(["asc", "desc"]).optional().catch(undefined),
  chip: z.enum(["active", "interviews", "stalled", "no_link", "independent"]).optional().catch(undefined),
  closed: z.boolean().optional().catch(undefined),
  priority: z.enum(["hot", "warm", "cold"]).optional().catch(undefined),
});

export const Route = createFileRoute("/_authenticated/portal/applicants/")({
  head: () => ({
    meta: [
      { title: "Applicant CRM — Vantage Financial" },
      { name: "description", content: "Manage applicants, recruiter assignments, uplines, and recruiting progress in Vantage Financial." },
      { property: "og:title", content: "Applicant CRM — Vantage Financial" },
      { property: "og:description", content: "Manage your organization’s applicants and recruiting progress in Vantage Financial." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  validateSearch: (s) => searchSchema.parse(s),
  component: ApplicantsPage,
});

type Scope = "mine" | "direct" | "downline" | "all";
const SCOPE_LABELS: Record<Scope, string> = {
  mine: "Just mine",
  direct: "Direct team",
  downline: "My organization",
  all: "All",
};
type View = "all" | "agency" | "pre_licensing";
type License = "all" | "licensed" | "unlicensed";

function ApplicantsPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const search = Route.useSearch();
  const { tab, open, type, referrer } = search;

  const activeTab: "list" | "pipeline" = tab === "pipeline" ? "pipeline" : "list";

  // Applicant record opens in a side drawer (deep-linkable via ?open=<id>).
  const [openId, setOpenId] = useState<string | null>(open ?? null);
  useEffect(() => {
    setOpenId(open ?? null);
  }, [open]);
  const closeDrawer = () => {
    setOpenId(null);
    if (open) navigate({ to: "/portal/applicants", search: { ...search, open: undefined, text: undefined } });
  };

  const [q, setQ] = useState("");
  const [scope, setScope] = useState<Scope>("downline");
  const [stage, setStage] = useState("");
  const [view, setView] = useState<View>("all");
  const [license, setLicense] = useState<License>("all");
  const [addOpen, setAddOpen] = useState(false);
  const [addStageId, setAddStageId] = useState<string | null>(null);

  useEffect(() => {
    const saved =
      typeof window !== "undefined" ? (localStorage.getItem("vantage_crm_scope_v2") as Scope | null) : null;
    if (saved && ["mine", "direct", "downline", "all"].includes(saved)) setScope(saved);
  }, []);
  useEffect(() => {
    if (typeof window !== "undefined") localStorage.setItem("vantage_crm_scope_v2", scope);
  }, [scope]);
  useEffect(() => {
    const saved =
      typeof window !== "undefined"
        ? (localStorage.getItem("vantage_crm_license_v1") as License | null)
        : null;
    if (saved && ["all", "licensed", "unlicensed"].includes(saved)) setLicense(saved);
  }, []);
  // Skip the first run so the mount-time default can't overwrite the saved choice
  // before the read above has been applied.
  const licenseSaved = useRef(false);
  useEffect(() => {
    if (!licenseSaved.current) {
      licenseSaved.current = true;
      return;
    }
    if (typeof window !== "undefined") localStorage.setItem("vantage_crm_license_v1", license);
  }, [license]);

  const fn = useServerFn(listApplicants);
  const changeStage = useServerFn(updateApplicantStage);
  const saveApplicant = useServerFn(updateApplicant);

  // Shared query drives both tabs. The List tab additionally applies q/stage/view.
  const applicantsQ = useQuery({
    queryKey: ["applicants", { q, scope, stage, view, type, referrer, tab: activeTab }],
    queryFn: () =>
      fn({
        data:
          activeTab === "pipeline"
            ? { scope, limit: 1000, q, stage: "", view: "all", type: type ?? "", referrer: referrer ?? "" }
            : { q, scope, stage: stage === "declined" || stage === "independent" ? "" : stage, view, type: type ?? "", referrer: referrer ?? "", limit: 1000 },
      }),
  });
  const { data, isLoading } = applicantsQ;

  const stages = data?.stages ?? [];
  const stageMap = useMemo(() => {
    const m: Record<string, { name: string; color: string; slug?: string }> = {};
    for (const s of stages) m[s.id] = { name: s.name, color: s.color, slug: (s as any).slug };
    return m;
  }, [stages]);
  const onboardingStageIds = useMemo(
    () => new Set(stages.filter((s: any) => s.slug === "onboarding").map((s: any) => s.id)),
    [stages],
  );

  function nextStageOf(currentId: string | null) {
    if (!currentId) return null;
    const i = stages.findIndex((s) => s.id === currentId);
    if (i < 0 || i >= stages.length - 1) return null;
    return stages[i + 1];
  }
  const [linkPrompt, setLinkPrompt] = useState<{ id: string; name: string } | null>(null);

  function maybePromptLink(a: any, targetStageId: string) {
    if (onboardingStageIds.has(targetStageId) && !a.assigned_agentlink_link_id) {
      setLinkPrompt({
        id: a.id,
        name: [a.first_name, a.last_name].filter(Boolean).join(" ") || a.email,
      });
    }
  }

  async function moveNext(a: any) {
    const next = nextStageOf(a.current_stage_id);
    if (!next) return;
    await changeStage({ data: { id: a.id, stage_id: next.id } });
    qc.invalidateQueries({ queryKey: ["applicants"] });
    qc.invalidateQueries({ queryKey: ["dashboard"] });
    maybePromptLink(a, next.id);
  }
  async function moveToStage(a: any, stageId: string, opts: { confirmed?: boolean; quiet?: boolean } = {}) {
    if (!stageId) return;
    try {
      if (stageId === "independent") {
        if (!opts.confirmed && !window.confirm("This sends the independent agent email with the InsuraCloud signup and Discord links. Continue?")) return;
        await saveApplicant({ data: { id: a.id, recruiting_status: "independent" } });
        await Promise.all([
          qc.invalidateQueries({ queryKey: ["applicants"] }),
          qc.invalidateQueries({ queryKey: ["applicant", a.id] }),
          qc.invalidateQueries({ queryKey: ["dashboard"] }),
        ]);
        if (!opts.quiet) notify.success("Marked as Hired – Independent");
        return;
      }
      if (stageId === "declined") {
        await saveApplicant({ data: { id: a.id, recruiting_status: "declined" } });
      } else {
        await changeStage({ data: { id: a.id, stage_id: stageId } });
        if (a.recruiting_status === "declined" || a.recruiting_status === "independent") {
          await saveApplicant({ data: { id: a.id, recruiting_status: "pending" } });
        }
        maybePromptLink(a, stageId);
      }
      qc.invalidateQueries({ queryKey: ["applicants"] });
      qc.invalidateQueries({ queryKey: ["applicant", a.id] });
      qc.invalidateQueries({ queryKey: ["dashboard"] });
    } catch (e) {
      if (opts.quiet) throw e;
      notify.error("Couldn't move them to that stage", "Please try again in a moment.");
    }
  }

  function setTab(t: "list" | "pipeline") {
    navigate({ to: "/portal/applicants", search: { ...search, open: undefined, tab: t === "pipeline" ? ("pipeline" as const) : undefined } });
  }

  const applicants = data?.applicants ?? [];
  const setSearch = (patch: Record<string, unknown>) =>
    navigate({ to: "/portal/applicants", search: (prev: any) => ({ ...prev, ...patch }), replace: true });
  const chipCounts = useMemo(() => {
    const now = new Date();
    const counts = Object.fromEntries(SUMMARY_CHIPS.map((c) => [c, 0])) as Record<SummaryChip, number>;
    for (const a of applicants as any[]) {
      const ctx = { licensed: isLicensedApplicant(a, stageMap), onboardingStageIds, now };
      for (const c of SUMMARY_CHIPS) if (matchesChip(a, c, ctx)) counts[c] += 1;
    }
    return counts;
  }, [applicants, stageMap, onboardingStageIds]);

  return (
    <PortalShell>
      <PageBody>
        <PageHeader
          title="Applicants"
          description="Every recruit you're working, from first application through licensing."
          actions={
            <Button variant="primary" size="sm" onClick={() => setAddOpen(true)}>
              <Plus size={14} aria-hidden /> Add Applicant
            </Button>
          }
        />

        <div className="mb-4">
          <RecruitingLinkCard variant="compact" />
        </div>

        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <SegmentedControl
            size="sm"
            value={activeTab}
            onChange={(t) => setTab(t)}
            options={[
              { value: "list", label: "List" },
              { value: "pipeline", label: "Pipeline" },
            ]}
          />
          <SegmentedControl
            size="sm"
            value={scope}
            onChange={(s) => setScope(s)}
            options={(["downline", "mine", "direct", "all"] as const).map((s) => ({
              value: s,
              label: SCOPE_LABELS[s],
            }))}
          />
        </div>

        {activeTab === "list" && (
          <div className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-5" role="group" aria-label="Applicant summary">
            {SUMMARY_CHIPS.map((c) => {
              const on = search.chip === c;
              return (
                <button
                  key={c}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setSearch({ chip: on ? undefined : c })}
                  className="p-panel p-focus px-3 py-2.5 text-left transition hover:brightness-[1.08]"
                  style={on ? { borderColor: "var(--p-gold)", boxShadow: "0 0 0 1px var(--p-gold)" } : undefined}
                >
                  <div className="text-[20px] font-semibold leading-none">{isLoading ? "–" : chipCounts[c]}</div>
                  <div className="p-muted mt-1 text-[12px] leading-tight">{SUMMARY_CHIP_LABELS[c]}</div>
                </button>
              );
            })}
          </div>
        )}

        {applicantsQ.isError ? (
          <Panel>
            <ErrorState
              title="Couldn't load applicants"
              description="Your pipeline didn't load. Check your connection and try again."
              onRetry={() => applicantsQ.refetch()}
            />
          </Panel>
        ) : activeTab === "list" ? (
          <>
            <PossibleDuplicatesPanel onOpen={setOpenId} />

          <ListView
            data={data}
            isLoading={isLoading}
            q={q}
            setQ={setQ}
            stage={stage}
            setStage={setStage}
            view={view}
            setView={setView}
            license={license}
            setLicense={setLicense}
            setScope={setScope}
            stageMap={stageMap}
            onboardingStageIds={onboardingStageIds}
            nextStageOf={nextStageOf}
            moveNext={moveNext}
            moveToStage={moveToStage}
            onAssignLink={(a: any) =>
              setLinkPrompt({
                id: a.id,
                name: [a.first_name, a.last_name].filter(Boolean).join(" ") || a.email,
              })
            }
            onOpen={setOpenId}
            onAdd={() => setAddOpen(true)}
          />
          </>

        ) : (
          <PipelineView
            stages={stages}
            applicants={applicants}
            stageMap={stageMap}
            q={q}
            setQ={setQ}
            license={license}
            setLicense={setLicense}
            showClosed={!!search.closed}
            setShowClosed={(v: boolean) => setSearch({ closed: v || undefined })}
            onMove={moveToStage}
            isLoading={isLoading}
            onOpen={setOpenId}
            onAdd={(stageId) => {
              setAddStageId(stageId);
              setAddOpen(true);
            }}
          />
        )}
      </PageBody>

      {openId && <ApplicantRecord applicantId={openId} initialText={interviewTextKind(search.text)} variant="drawer" onClose={closeDrawer} />}

      {linkPrompt && (
        <AssignContractingLinkModal
          applicantId={linkPrompt.id}
          applicantName={linkPrompt.name}
          onClose={() => setLinkPrompt(null)}
        />
      )}

      {addOpen && (
        <AddApplicantModal
          defaultStageId={addStageId ?? undefined}
          onClose={() => {
            setAddOpen(false);
            setAddStageId(null);
          }}
          onCreated={(id) => {
            setAddOpen(false);
            setAddStageId(null);
            qc.invalidateQueries({ queryKey: ["applicants"] });
            setOpenId(id);
          }}
        />
      )}
    </PortalShell>
  );
}

function ListView({
  data,
  isLoading,
  q,
  setQ,
  stage,
  setStage,
  view,
  setView,
  license,
  setLicense,
  setScope,
  stageMap,
  onboardingStageIds,
  nextStageOf,
  moveNext,
  moveToStage,
  onAssignLink,
  onOpen,
  onAdd,
}: any) {
  const { type, referrer, chip, sort, dir, priority } = Route.useSearch();
  const navigateList = useNavigate();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [bulkBusy, setBulkBusy] = useState(false);
  const qcList = useQueryClient();
  const saveList = useServerFn(updateApplicant);
  const setFilter = (patch: Record<string, string | undefined>) =>
    navigateList({
      to: "/portal/applicants",
      search: (prev: any) => ({ ...prev, ...Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, v || undefined])) }),
      replace: true,
    });
  const referrerFn = useServerFn(listReferrerOptions);
  const referrersQ = useQuery({ queryKey: ["referrer-options"], queryFn: () => referrerFn(), staleTime: 300000 });
  const rows = useMemo(() => {
    const now = new Date();
    let all = (data?.applicants ?? []).filter((a: any) =>
      chip
        ? matchesChip(a, chip, { licensed: isLicensedApplicant(a, stageMap), onboardingStageIds, now })
        : stage === "declined" || stage === "independent" ? a.recruiting_status === stage : !stage || (a.recruiting_status !== "declined" && a.recruiting_status !== "independent"),
    );
    if (license !== "all")
      all = all.filter((a: any) =>
        license === "licensed" ? isLicensedApplicant(a, stageMap) : !isLicensedApplicant(a, stageMap),
      );
    if (priority) all = all.filter((a: any) => priorityOf(a.priority) === priority);
    return sort ? sortApplicants(all, sort, dir ?? "desc") : all;
  }, [data, license, stageMap, stage, chip, sort, dir, priority, onboardingStageIds]);

  const selectedRows = rows.filter((a: any) => selected.has(a.id));
  const allSelected = rows.length > 0 && selectedRows.length === rows.length;
  const toggle = (id: string) =>
    setSelected((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  async function bulkMove(target: string) {
    if (!target || selectedRows.length === 0) return;
    if (bulkMoveNeedsConfirm(target)) {
      const msg =
        target === "independent"
          ? `Mark ${selectedRows.length} applicant(s) as Hired – Independent? Each gets the independent agent email once.`
          : `Mark ${selectedRows.length} applicant(s) as Not Hired / Declined?`;
      if (!window.confirm(msg)) return;
    }
    setBulkBusy(true);
    let failed = 0;
    for (const a of selectedRows) {
      try {
        await moveToStage(a, target, { confirmed: true, quiet: true });
      } catch {
        failed += 1;
      }
    }
    setBulkBusy(false);
    setSelected(new Set());
    if (failed) notify.error(`${failed} couldn't be moved`, "The rest were updated.");
    else notify.success(`Moved ${selectedRows.length} applicant(s)`);
  }

  async function bulkReassign(recruiterId: string) {
    if (!recruiterId || selectedRows.length === 0) return;
    setBulkBusy(true);
    let failed = 0;
    for (const a of selectedRows) {
      try {
        await saveList({ data: { id: a.id, assigned_recruiter_id: recruiterId } });
      } catch {
        failed += 1;
      }
    }
    await qcList.invalidateQueries({ queryKey: ["applicants"] });
    setBulkBusy(false);
    setSelected(new Set());
    if (failed) notify.error(`${failed} couldn't be reassigned`, "The rest were updated.");
    else notify.success(`Reassigned ${selectedRows.length} applicant(s)`);
  }

  function exportCsv() {
    const csv = applicantsCsv(
      rows.map((a: any) => ({
        name: [a.first_name, a.last_name].filter(Boolean).join(" "),
        email: a.email ?? "",
        phone: formatPhone(a.phone) || "",
        state: a.state ?? "",
        recruiter: a.referring_recruiter_name ?? "",
        license: isLicensedApplicant(a, stageMap) ? "Licensed" : "Unlicensed",
        stage: isClosedRecruitingStatus(a.recruiting_status)
          ? recruitingStatusLabel(a.recruiting_status)
          : (a.current_stage_id ? stageMap[a.current_stage_id]?.name : "") ?? "",
        applied: a.created_at ? new Date(a.created_at).toISOString().slice(0, 10) : "",
      })),
    );
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `applicants-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const emptyState =
    view === "pre_licensing" ? (
      <EmptyState
        title="No pre-licensing follow-ups"
        description="Applicants who are hired but not yet licensed show up here so nobody stalls out. Nothing is waiting on you right now."
      />
    ) : license !== "all" ? (
      <EmptyState
        title={license === "licensed" ? "No licensed applicants here" : "No unlicensed applicants here"}
        description={
          license === "licensed"
            ? "Nobody in this view holds a life insurance license yet. Switch to unlicensed to see who's still working toward it."
            : "Everyone in this view is already licensed. Switch to licensed to see the whole group."
        }
        action={
          <Button size="sm" variant="secondary" onClick={() => setLicense("all")}>
            Show all licenses
          </Button>
        }
      />
    ) : (
      <EmptyState
        title="No applicants match these filters"
        description="Applicants arrive from your recruiting link, or you can add one by hand. Widen the scope to see the whole organization."
        action={
          <>
            <Button size="sm" variant="secondary" onClick={() => setScope("all")}>
              View all scopes
            </Button>
            <Button size="sm" variant="primary" onClick={onAdd}>
              <Plus size={14} aria-hidden /> Add Applicant
            </Button>
          </>
        }
      />
    );

  return (
    <>
      <Toolbar className="mb-3">
        <SearchField value={q} onChange={setQ} placeholder="Search by name, email, or phone…" />
        {view === "all" && (
          <Select
            className="w-auto max-w-[200px]"
            aria-label="Filter by stage"
            value={stage}
            onChange={(e) => setStage(e.target.value)}
          >
            <option value="">All stages</option>
            {(data?.stages ?? []).map((s: any) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
            <option value="declined">Not Hired / Declined</option>
              <option value="independent">Hired – Independent (InsuraCloud)</option>
          </Select>
        )}
        {view === "all" && (
          <Select
            className="w-auto max-w-[190px]"
            aria-label="License status"
            value={license}
            onChange={(e) => setLicense(e.target.value as License)}
          >
            <option value="all">All licenses</option>
            <option value="licensed">Licensed only</option>
            <option value="unlicensed">Unlicensed only</option>
          </Select>
        )}
        <Select
          className="w-auto max-w-[190px]"
          aria-label="Applicant type"
          value={type ?? ""}
          onChange={(e) => setFilter({ type: e.target.value })}
        >
          <option value="">All types</option>
          <option value="agent">Agent applicants</option>
          <option value="builder">Agency – Builder</option>
          <option value="owner">Agency – Owner</option>
        </Select>
        <Select
          className="w-auto max-w-[200px]"
          aria-label="Referred by"
          value={referrer ?? ""}
          onChange={(e) => setFilter({ referrer: e.target.value })}
        >
          <option value="">Referred by: anyone</option>
          {(referrersQ.data ?? []).map((r) => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </Select>
        <Select
          className="w-auto max-w-[180px]"
          aria-label="Sort by"
          value={sort ?? ""}
          onChange={(e) => setFilter({ sort: e.target.value })}
        >
          <option value="">Sort: default</option>
          <option value="applied">Sort: Applied date</option>
          <option value="active">Sort: Last active</option>
          <option value="follow_up">Sort: Follow-up due</option>
          <option value="recruiter">Sort: Recruiter</option>
          <option value="priority">Sort: Priority</option>
        </Select>
        <Select
          className="w-auto max-w-[160px]"
          aria-label="Priority filter"
          value={priority ?? ""}
          onChange={(e) => setFilter({ priority: e.target.value })}
        >
          <option value="">Priority: any</option>
          {PRIORITIES.map((p) => <option key={p} value={p}>Priority: {PRIORITY_LABELS[p]}</option>)}
        </Select>
        {sort && (
          <IconButton
            size="sm"
            label={(dir ?? "desc") === "desc" ? "Sort ascending" : "Sort descending"}
            onClick={() => setFilter({ dir: (dir ?? "desc") === "desc" ? "asc" : "desc" })}
          >
            {(dir ?? "desc") === "desc" ? <ArrowDown size={14} aria-hidden /> : <ArrowUp size={14} aria-hidden />}
          </IconButton>
        )}
        <Button size="sm" variant="secondary" onClick={exportCsv} disabled={rows.length === 0}>
          <Download size={14} aria-hidden /> Export CSV
        </Button>
        <ToolbarSpacer />
        <SegmentedControl
          size="sm"
          value={view}
          onChange={setView}
          options={[
            { value: "all", label: "All applicants" },
            { value: "pre_licensing", label: "Pre-Licensing" },
          ]}
        />
      </Toolbar>

      {view === "pre_licensing" && (
        <p className="p-muted mb-3">
          Hired but not yet licensed, sorted by longest since last follow-up — the most overdue
          check-ins are at the top.
        </p>
      )}

      {view === "all" && license !== "all" && (
        <p className="p-muted mb-3">
          Showing {rows.length} {license === "licensed" ? "licensed" : "unlicensed"} of{" "}
          {(data?.applicants ?? []).length} applicants.
        </p>
      )}

      {chip && (
        <p className="p-muted mb-3">
          Showing {SUMMARY_CHIP_LABELS[chip].toLowerCase()} ({rows.length}).{" "}
          <button type="button" className="underline" onClick={() => setFilter({ chip: undefined })}>
            Clear
          </button>
        </p>
      )}

      {selectedRows.length > 0 && (
        <div className="p-panel mb-3 flex flex-wrap items-center gap-2 px-3 py-2">
          <span className="p-body font-medium">{selectedRows.length} selected</span>
          <Select
            className="h-8 w-auto max-w-[220px] py-0 text-[12.5px]"
            aria-label="Move selected to stage"
            value=""
            disabled={bulkBusy}
            onChange={(e) => bulkMove(e.target.value)}
          >
            <option value="">Move to stage…</option>
            {(data?.stages ?? []).map((st: any) => (
              <option key={st.id} value={st.id}>{st.name}</option>
            ))}
            <option value="declined">Not Hired / Declined</option>
            <option value="independent">Hired – Independent (InsuraCloud)</option>
          </Select>
          <Select
            className="h-8 w-auto max-w-[220px] py-0 text-[12.5px]"
            aria-label="Reassign selected recruiter"
            value=""
            disabled={bulkBusy}
            onChange={(e) => bulkReassign(e.target.value)}
          >
            <option value="">Reassign recruiter…</option>
            {(referrersQ.data ?? []).map((r) => (
              <option key={r.id} value={r.id}>{r.name}</option>
            ))}
          </Select>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())} disabled={bulkBusy}>
            Clear selection
          </Button>
        </div>
      )}

      {/* Mobile: stacked cards (the 6-column table is too wide for phones). */}
      <div className="flex flex-col gap-2.5 sm:hidden">
        {isLoading ? (
          <div className="p-panel p-4">
            <ListSkeleton rows={4} />
          </div>
        ) : rows.length === 0 ? (
          <div className="p-panel">{emptyState}</div>
        ) : (
          rows.map((a: any) => {
            const s = a.current_stage_id ? stageMap[a.current_stage_id] : null;
            const next = nextStageOf(a.current_stage_id);
            const licensed = isLicensedApplicant(a, stageMap);
            return (
              <div key={a.id} className="p-panel p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 shrink-0"
                    aria-label={`Select ${a.first_name} ${a.last_name}`}
                    checked={selected.has(a.id)}
                    onChange={() => toggle(a.id)}
                  />
                  <button onClick={() => onOpen(a.id)} className="min-w-0 flex-1 text-left">
                    <div className="p-body font-semibold truncate">
                      {a.first_name} {a.last_name}
                      {(a as any).applicant_type === "agency" && (
                        <span className={`ml-2 rounded-full px-2 py-0.5 text-[11px] font-semibold ${(a as any).agency_track === "owner" ? "bg-[color:var(--p-info,#3b82f6)]/15 text-[color:var(--p-info,#60a5fa)]" : "bg-primary/15 text-primary"}`}>
                          Agency{(a as any).agency_track ? ` – ${({ launch_pad: "Legacy Launch Pad", builder: "Builder", owner: "Owner" } as Record<string, string>)[(a as any).agency_track]}` : ""}
                        </span>
                      )}
                    </div>
                    <div className="p-muted truncate">
                      {a.city || "—"}
                      {a.state ? `, ${a.state}` : ""}
                    </div>
                  </button>
                  {a.recruiting_status === "declined" ? <Badge tone="red">Not Hired / Declined</Badge> : a.recruiting_status === "independent" ? <Badge tone="blue">Independent Agent</Badge> : s ? <StageChip stage={s} /> : null}
                </div>

                <div className="p-muted mt-2 truncate text-[12.5px]">
                  {a.email}
                  {a.phone ? ` · ${formatPhone(a.phone)}` : ""}
                  {instagramLabel(a.instagram_handle)
                    ? ` · ${instagramLabel(a.instagram_handle)}`
                    : ""}
                </div>

                <div className="mt-2 flex flex-wrap gap-1">
                  {a.current_stage_id && onboardingStageIds.has(a.current_stage_id)
                    ? (() => {
                        const p = onboardingProgress(a.onboarding_steps);
                        return (
                          <Badge tone={p.done === p.total ? "green" : "amber"}>
                            Onboarding {p.done}/{p.total}
                          </Badge>
                        );
                      })()
                    : null}
                  {a.current_stage_id &&
                  onboardingStageIds.has(a.current_stage_id) &&
                  !a.assigned_agentlink_link_id ? (
                    <button type="button" onClick={() => onAssignLink(a)}>
                      <Badge tone="red">No contracting link — assign</Badge>
                    </button>
                  ) : null}
                  <Badge tone={licensed ? "green" : "amber"}>{licensed ? "Licensed" : "Unlicensed"}</Badge>
                  {isClosedRecruitingStatus(a.recruiting_status) ? <Badge tone={recruitingStatusTone(a.recruiting_status)}>{recruitingStatusLabel(a.recruiting_status)}</Badge> : a.hired_at && <Badge tone="green">Hired</Badge>}
                  {!a.hired_at && a.evaluation_completed_at && <Badge>Evaluated</Badge>}
                  {a.calendly_scheduled_at && <Badge>Scheduled</Badge>}
                  {a.discord_confirmed && <Badge tone="green" dot>Discord</Badge>}
                </div>

                <ExamBadges applicant={a} />
                <div className="mt-2 flex items-center justify-between gap-2">
                  <StageAge a={a} stageMap={stageMap} />
                  <QuickContact a={a} />
                </div>
                <PriorityDot value={a.priority} />{a.age_routed && <Badge tone="blue" className="mt-2">36+ · Independent route</Badge>}
                {view === "pre_licensing" &&
                  (() => {
                    const days = a.last_follow_up_at ? daysSince(a.last_follow_up_at) : null;
                    const overdue = days === null || days > 7;
                    return (
                      <div className="mt-2">
                        <Badge tone={overdue ? "red" : "green"}>
                          {days === null ? "No follow-up yet" : `${days}d since follow-up`}
                        </Badge>
                      </div>
                    );
                  })()}

                <div
                  className="mt-3 flex items-center gap-2 border-t pt-3"
                  style={{ borderColor: "var(--p-border)" }}
                >
                  <span className="p-muted flex-1 truncate text-[12px]">
                    Applied {shortDate(a.created_at)} · Active {relative(a.updated_at)}
                  </span>
                  {next && (
                    <Button
                      size="sm"
                      variant="ghost"
                      className="min-h-11"
                      onClick={() => moveNext(a)}
                    >
                      {next.name} <ChevronRight size={14} aria-hidden />
                    </Button>
                  )}
                  <Button size="sm" variant="secondary" className="min-h-11" onClick={() => onOpen(a.id)}>
                    Open
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>

      <TableWrap className="hidden sm:block">
        <Table>
          <THead>
            <TH>
              <input
                type="checkbox"
                aria-label="Select all applicants"
                checked={allSelected}
                onChange={() => setSelected(allSelected ? new Set() : new Set(rows.map((a: any) => a.id)))}
              />
            </TH>
            <TH>Applicant</TH>
            <TH>Contact</TH>
            <TH>Stage</TH>
            <TH>Statuses</TH>
            <TH>Dates</TH>
            <TH align="right">Actions</TH>
          </THead>
          <tbody>
            {isLoading ? (
              Array.from({ length: 6 }).map((_, i) => (
                <TR key={i}>
                  {Array.from({ length: 7 }).map((__, c) => (
                    <TD key={c}>
                      <Skeleton className="h-3" style={{ maxWidth: c === 0 ? 160 : 110 }} />
                    </TD>
                  ))}
                </TR>
              ))
            ) : rows.length === 0 ? (
              <TR>
                <TD colSpan={7}>{emptyState}</TD>
              </TR>
            ) : (
              rows.map((a: any) => {
                const next = nextStageOf(a.current_stage_id);
                const licensed = isLicensedApplicant(a, stageMap);
                return (
                  <TR key={a.id}>
                    <TD>
                      <input
                        type="checkbox"
                        aria-label={`Select ${a.first_name} ${a.last_name}`}
                        checked={selected.has(a.id)}
                        onChange={() => toggle(a.id)}
                      />
                    </TD>
                    <TD>
                      <button onClick={() => onOpen(a.id)} className="block min-w-0 text-left">
                        <div className="p-body font-semibold truncate hover:opacity-80">
                          {a.first_name} {a.last_name}
                        </div>
                        {(a as any).applicant_type === "agency" && (
                          <Badge tone="gold" className="mt-1">
                            Agency{(a as any).agency_track ? ` – ${({ launch_pad: "Legacy Launch Pad", builder: "Builder", owner: "Owner" } as Record<string, string>)[(a as any).agency_track]}` : ""}
                          </Badge>
                        )}
                        <PriorityDot value={a.priority} />{a.age_routed && <Badge tone="blue" className="mt-1">36+ · Independent route</Badge>}
                        <div className="p-muted truncate">
                          {a.city || "—"}
                          {a.state ? `, ${a.state}` : ""}
                          {a.referring_recruiter_name ? ` · ref: ${a.referring_recruiter_name}` : ""}
                        </div>
                      </button>
                    </TD>
                    <TD>
                      <div className="p-body truncate max-w-[200px]">{a.email}</div>
                      <div className="p-muted">{formatPhone(a.phone) || "—"}</div>
                      <QuickContact a={a} />
                      {instagramUrl(a.instagram_handle) ? (
                        <a
                          href={instagramUrl(a.instagram_handle)}
                          target="_blank"
                          rel="noreferrer noopener"
                          onClick={(e) => e.stopPropagation()}
                          className="p-muted truncate text-[var(--p-gold)] hover:underline"
                        >
                          {instagramLabel(a.instagram_handle)}
                        </a>
                      ) : null}
                    </TD>
                    <TD>
                      {/* Inline stage change — no need to open the record. */}
                      <Select
                        aria-label={`Stage for ${a.first_name} ${a.last_name}`}
                        value={a.recruiting_status === "declined" || a.recruiting_status === "independent" ? a.recruiting_status : a.current_stage_id ?? ""}
                        onChange={(e) => moveToStage(a, e.target.value)}
                        className="h-8 w-auto max-w-[180px] py-0 text-[12.5px]"
                      >
                        {!a.current_stage_id && <option value="">—</option>}
                        {(data?.stages ?? []).map((st: any) => (
                          <option key={st.id} value={st.id}>
                            {st.name}
                          </option>
                        ))}
                        <option value="declined">Not Hired / Declined</option>
              <option value="independent">Hired – Independent (InsuraCloud)</option>
                      </Select>
                    </TD>
                    <TD>
                      <div className="flex flex-wrap gap-1">
                        {a.current_stage_id && onboardingStageIds.has(a.current_stage_id)
                          ? (() => {
                              const p = onboardingProgress(a.onboarding_steps);
                              return (
                                <Badge tone={p.done === p.total ? "green" : "amber"}>
                                  Onboarding {p.done}/{p.total}
                                </Badge>
                              );
                            })()
                          : null}
                        {a.current_stage_id &&
                        onboardingStageIds.has(a.current_stage_id) &&
                        !a.assigned_agentlink_link_id ? (
                          <button type="button" onClick={() => onAssignLink(a)}>
                            <Badge tone="red">No contracting link — assign</Badge>
                          </button>
                        ) : null}
                        <Badge tone={licensed ? "green" : "amber"}>
                          {licensed ? "Licensed" : "Unlicensed"}
                        </Badge>
                        {isClosedRecruitingStatus(a.recruiting_status) ? <Badge tone={recruitingStatusTone(a.recruiting_status)}>{recruitingStatusLabel(a.recruiting_status)}</Badge> : a.hired_at && <Badge tone="green">Hired</Badge>}
                        {!a.hired_at && a.evaluation_completed_at && <Badge>Evaluated</Badge>}
                        {a.calendly_scheduled_at && <Badge>Scheduled</Badge>}
                        {a.discord_confirmed && <Badge tone="green" dot>Discord</Badge>}
                      </div>
                      <ExamBadges applicant={a} />
                    </TD>
                    <TD>
                      <div className="p-muted">
                        <div>Applied {shortDate(a.created_at)}</div>
                        <div>Active {relative(a.updated_at)}</div>
                        <StageAge a={a} stageMap={stageMap} />
                        {view === "pre_licensing" &&
                          (() => {
                            const days = a.last_follow_up_at ? daysSince(a.last_follow_up_at) : null;
                            const overdue = days === null || days > 7;
                            return (
                              <div className="mt-0.5">
                                <Badge tone={overdue ? "red" : "green"}>
                                  {days === null ? "No follow-up yet" : `${days}d since follow-up`}
                                </Badge>
                              </div>
                            );
                          })()}
                      </div>
                    </TD>
                    <TD align="right">
                      <div className="flex items-center justify-end gap-1.5">
                        {next && (
                          <IconButton
                            size="sm"
                            label={`Move to ${next.name}`}
                            onClick={() => moveNext(a)}
                          >
                            <ChevronRight size={15} aria-hidden />
                          </IconButton>
                        )}
                        <Button size="sm" variant="secondary" onClick={() => onOpen(a.id)}>Open</Button>
                      </div>
                    </TD>
                  </TR>
                );
              })
            )}
          </tbody>
        </Table>
      </TableWrap>
    </>
  );
}

function StageAge({ a, stageMap }: { a: any; stageMap: Record<string, { name: string }> }) {
  if (isClosedRecruitingStatus(a.recruiting_status) || !a.current_stage_id) return null;
  const days = daysBetween(a.stage_entered_at, new Date());
  if (days === null) return null;
  const tone = stageAgingTone(days);
  const name = stageMap[a.current_stage_id]?.name ?? "stage";
  const label = `In ${name} for ${days} day${days === 1 ? "" : "s"}`;
  return tone === "neutral" ? (
    <div className="p-muted text-[12px]">{label}</div>
  ) : (
    <Badge tone={tone} className="mt-0.5">{label}</Badge>
  );
}

function QuickContact({ a }: { a: any }) {
  const digits = typeof a.phone === "string" ? a.phone.replace(/[^\d+]/g, "") : "";
  const name = [a.first_name, a.last_name].filter(Boolean).join(" ");
  const cls =
    "p-focus inline-flex h-8 w-8 items-center justify-center rounded-md transition hover:bg-[var(--p-hover)]";
  return (
    <div className="mt-1 flex shrink-0 items-center gap-0.5">
      {digits && (
        <a href={`tel:${digits}`} className={cls} aria-label={`Call ${name}`} title="Call">
          <Phone size={14} aria-hidden />
        </a>
      )}
      {digits && (
        <a href={`sms:${digits}`} className={cls} aria-label={`Text ${name}`} title="Text">
          <MessageSquare size={14} aria-hidden />
        </a>
      )}
      {a.email && (
        <a href={`mailto:${a.email}`} className={cls} aria-label={`Email ${name}`} title="Email">
          <Mail size={14} aria-hidden />
        </a>
      )}
    </div>
  );
}

const CLOSED_COLUMNS = [
  { id: "independent", name: "Hired – Independent", color: "#3b82f6" },
  { id: "declined", name: "Not Hired / Declined", color: "#ef4444" },
];

function PipelineView({
  stages,
  applicants,
  isLoading,
  onAdd,
  onOpen,
  stageMap,
  q,
  setQ,
  license,
  setLicense,
  showClosed,
  setShowClosed,
  onMove,
}: {
  stages: any[];
  applicants: any[];
  isLoading: boolean;
  onAdd: (stageId: string | null) => void;
  onOpen: (id: string) => void;
  stageMap: Record<string, { name: string; color: string }>;
  q: string;
  setQ: (v: string) => void;
  license: License;
  setLicense: (v: License) => void;
  showClosed: boolean;
  setShowClosed: (v: boolean) => void;
  onMove: (a: any, stageId: string) => Promise<void>;
}) {
  const { type, referrer } = Route.useSearch();
  const nav = useNavigate();
  const referrerFn = useServerFn(listReferrerOptions);
  const referrersQ = useQuery({ queryKey: ["referrer-options"], queryFn: () => referrerFn(), staleTime: 300000 });
  const setFilter = (patch: Record<string, string | undefined>) =>
    nav({
      to: "/portal/applicants",
      search: (prev: any) => ({ ...prev, ...Object.fromEntries(Object.entries(patch).map(([k, v]) => [k, v || undefined])) }),
      replace: true,
    });
  const [dragId, setDragId] = useState<string | null>(null);
  const [overCol, setOverCol] = useState<string | null>(null);

  const visible = useMemo(
    () =>
      license === "all"
        ? applicants
        : applicants.filter((a: any) =>
            license === "licensed" ? isLicensedApplicant(a, stageMap) : !isLicensedApplicant(a, stageMap),
          ),
    [applicants, license, stageMap],
  );

  const toolbar = (
    <Toolbar className="mb-3">
      <SearchField value={q} onChange={setQ} placeholder="Search by name, email, or phone…" />
      <Select className="w-auto max-w-[190px]" aria-label="License status" value={license} onChange={(e) => setLicense(e.target.value as License)}>
        <option value="all">All licenses</option>
        <option value="licensed">Licensed only</option>
        <option value="unlicensed">Unlicensed only</option>
      </Select>
      <Select className="w-auto max-w-[190px]" aria-label="Applicant type" value={type ?? ""} onChange={(e) => setFilter({ type: e.target.value })}>
        <option value="">All types</option>
        <option value="agent">Agent applicants</option>
        <option value="builder">Agency – Builder</option>
        <option value="owner">Agency – Owner</option>
      </Select>
      <Select className="w-auto max-w-[200px]" aria-label="Referred by" value={referrer ?? ""} onChange={(e) => setFilter({ referrer: e.target.value })}>
        <option value="">Referred by: anyone</option>
        {(referrersQ.data ?? []).map((r) => (
          <option key={r.id} value={r.id}>{r.name}</option>
        ))}
      </Select>
      <ToolbarSpacer />
      <label className="p-body flex items-center gap-2 text-[13px]">
        <input type="checkbox" checked={showClosed} onChange={(e) => setShowClosed(e.target.checked)} />
        Show closed
      </label>
    </Toolbar>
  );

  if (isLoading)
    return (
      <>
        {toolbar}
        <div className="p-snap-x -mx-4 flex gap-3 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="p-snap-item w-[82vw] min-w-[82vw] flex-1 sm:w-auto sm:min-w-[240px]">
              <div className="mb-2 rounded-[10px] border px-2.5 py-2.5" style={{ background: "var(--p-raised)", borderColor: "var(--p-border)" }}>
                <Skeleton className="h-2.5 w-24" />
              </div>
              <div className="flex flex-col gap-1.5">
                {Array.from({ length: 3 }).map((__, r) => (
                  <div key={r} className="p-panel px-2.5 py-3">
                    <Skeleton className="h-3 w-2/3" />
                    <Skeleton className="mt-2 h-2.5 w-1/2" />
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </>
    );

  if (stages.length === 0)
    return (
      <Panel>
        <EmptyState
          title="No pipeline stages yet"
          description="Stages define how a recruit moves from application to licensed agent. An admin can set them up under Admin → Pipeline stages."
        />
      </Panel>
    );

  const columns: Array<{ id: string; name: string; color: string; closed: boolean }> = [
    ...stages.map((s: any) => ({ id: s.id as string, name: s.name as string, color: (s.color as string) || "var(--p-gold)", closed: false })),
    ...(showClosed ? CLOSED_COLUMNS.map((c) => ({ ...c, closed: true })) : []),
  ];
  const activeIds = stages.map((s: any) => s.id as string);
  const columnOf = (a: any) =>
    a.recruiting_status === "declined" || a.recruiting_status === "independent" ? a.recruiting_status : a.current_stage_id;

  const drop = (colId: string) => {
    const a = visible.find((x: any) => x.id === dragId);
    setDragId(null);
    setOverCol(null);
    if (a && columnOf(a) !== colId) void onMove(a, colId);
  };

  return (
    <>
      {toolbar}
      <p className="p-muted mb-2 text-[12.5px]">Drag a card to another column, or use the arrows on a card to move it one stage.</p>
      <div className="p-snap-x -mx-4 flex gap-3 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0">
        {columns.map((s) => {
          const items = visible.filter((a: any) => columnOf(a) === s.id);
          return (
            <div
              key={s.id}
              data-testid={`pipeline-column-${s.id}`}
              className="p-snap-item w-[82vw] min-w-[82vw] flex-1 rounded-[12px] sm:w-auto sm:min-w-[240px]"
              style={overCol === s.id ? { outline: "2px dashed var(--p-gold)", outlineOffset: 2 } : undefined}
              onDragOver={(e) => {
                if (!dragId) return;
                e.preventDefault();
                if (overCol !== s.id) setOverCol(s.id);
              }}
              onDragLeave={() => setOverCol((c) => (c === s.id ? null : c))}
              onDrop={(e) => {
                e.preventDefault();
                drop(s.id);
              }}
            >
              <div className="mb-2 flex items-center justify-between rounded-[10px] border px-2.5 py-2" style={{ background: "var(--p-raised)", borderColor: "var(--p-border)" }}>
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: s.color }} />
                  <span className="p-label truncate">{s.name}</span>
                  <span className="p-muted shrink-0">({items.length})</span>
                </div>
                {!s.closed && (
                  <IconButton size="sm" label={`Add applicant to ${s.name}`} onClick={() => onAdd(s.id)} className="h-7 w-7">
                    <Plus size={14} aria-hidden />
                  </IconButton>
                )}
              </div>
              <div className="flex flex-col gap-1.5">
                {items.map((a: any) => {
                  const idx = activeIds.indexOf(a.current_stage_id);
                  const prev = !s.closed && idx > 0 ? stages[idx - 1] : null;
                  const next = !s.closed && idx >= 0 && idx < stages.length - 1 ? stages[idx + 1] : null;
                  const name = `${a.first_name ?? ""} ${a.last_name ?? ""}`.trim();
                  return (
                    <div
                      key={a.id}
                      draggable
                      onDragStart={(e) => {
                        setDragId(a.id);
                        e.dataTransfer.effectAllowed = "move";
                      }}
                      onDragEnd={() => {
                        setDragId(null);
                        setOverCol(null);
                      }}
                      className="p-panel px-2.5 py-2"
                      style={{ minHeight: 72, opacity: dragId === a.id ? 0.5 : 1, cursor: "grab" }}
                    >
                      <button onClick={() => onOpen(a.id)} className="block w-full text-left transition hover:brightness-[1.08]">
                        <div className="p-body truncate font-medium">{name}</div>
                        {a.applicant_type === "agency" && (
                          <Badge tone="gold" className="mt-1">
                            Agency{a.agency_track ? ` – ${({ launch_pad: "Legacy Launch Pad", builder: "Builder", owner: "Owner" } as Record<string, string>)[a.agency_track]}` : ""}
                          </Badge>
                        )}
                        <PriorityDot value={a.priority} />{a.age_routed && <Badge tone="blue" className="mt-1">36+ · Independent route</Badge>}
                        <div className="p-muted truncate">
                          {a.city ?? ""}
                          {a.state ? `, ${a.state}` : ""}
                        </div>
                        <div className="p-muted mt-1 truncate">{a.email}</div>
                      </button>
                      <ExamBadges applicant={a} />
                      <StageAge a={a} stageMap={stageMap} />
                      {(prev || next) && (
                        <div className="mt-1.5 flex items-center justify-between gap-1">
                          {prev ? (
                            <IconButton size="sm" className="h-7 w-7" label={`Move ${name} back to ${prev.name}`} onClick={() => onMove(a, prev.id)}>
                              <ChevronLeft size={14} aria-hidden />
                            </IconButton>
                          ) : (
                            <span />
                          )}
                          {next && (
                            <IconButton size="sm" className="h-7 w-7" label={`Move ${name} to ${next.name}`} onClick={() => onMove(a, next.id)}>
                              <ChevronRight size={14} aria-hidden />
                            </IconButton>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
                {!s.closed && (
                  <button
                    onClick={() => onAdd(s.id)}
                    className="p-focus flex items-center justify-center gap-1 rounded-[10px] border border-dashed py-2 text-[12.5px] transition hover:bg-[var(--p-hover)]"
                    style={{ borderColor: "var(--p-border)", color: "var(--p-text-3)" }}
                  >
                    <Plus size={13} aria-hidden /> Add applicant
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}
function daysSince(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86400_000);
}
function relative(iso: string) {
  const d = Date.now() - new Date(iso).getTime();
  const m = Math.floor(d / 60000);
  if (m < 1) return "now";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h`;
  return `${Math.floor(h / 24)}d`;
}

/** Pipeline stage pill. Stage colors are admin-configured, so they stay inline. */
function StageChip({ stage }: { stage: { name: string; color: string } }) {
  const color = stage.color || "var(--p-gold)";
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1.5 rounded-md px-2 py-0.5 text-[12px] font-medium whitespace-nowrap"
      style={{ color, background: `color-mix(in oklab, ${color} 14%, transparent)` }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: color }} aria-hidden />
      {stage.name}
    </span>
  );
}

function PriorityDot({ value }: { value?: string | null }) {
  const p = priorityOf(value);
  if (!p) return null;
  const tone = p === "hot" ? "red" : p === "warm" ? "amber" : "blue";
  return <Badge tone={tone} className="mr-1 mt-1">{PRIORITY_LABELS[p]}</Badge>;
}
