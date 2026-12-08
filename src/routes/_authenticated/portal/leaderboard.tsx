import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Trophy } from "lucide-react";
import { PortalShell } from "@/components/vantage/portal-shell";
import { getCompanyLeaderboard, type CompanyLeaderboardRow } from "@/lib/portal.functions";
import { POSITION_TITLES, positionTitle } from "@/lib/positions";
import {
  PageHeader, PageBody, Toolbar, Select, SegmentedControl, TableWrap, Table, THead, TH, TR, TD,
  Avatar, Badge, EmptyState, ErrorState, TableSkeleton, Modal, Panel,
} from "@/components/portal/ui";

export const Route = createFileRoute("/_authenticated/portal/leaderboard")({
  head: () => ({ meta: [
    { title: "Leaderboard — Vantage Portal" },
    { name: "description", content: "Vantage Financial recruiting rankings and current team positions." },
    { property: "og:title", content: "Leaderboard — Vantage Portal" },
    { property: "og:description", content: "Vantage Financial recruiting rankings and current team positions." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex" },
  ] }),
  component: LeaderboardPage,
});

type Board = "recruiting" | "production";
type Metric = "new_applicants" | "contacted" | "interviews_scheduled" | "interviews_completed" | "promoted";
type Period = "today" | "week" | "month" | "quarter" | "year" | "all";

const METRICS: { key: Metric; label: string }[] = [
  { key: "new_applicants", label: "New Applicants" },
  { key: "interviews_scheduled", label: "Interviews Scheduled" },
  { key: "interviews_completed", label: "Interviews Completed" },
  { key: "promoted", label: "Activated" },
];
const PERIODS: { key: Period; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "week", label: "Week" },
  { key: "month", label: "Month" },
  { key: "quarter", label: "Quarter" },
  { key: "year", label: "Year" },
  { key: "all", label: "All time" },
];

type Ranked = CompanyLeaderboardRow & { rank: number; move: number };

function LeaderboardPage() {
  const [board, setBoard] = useState<Board>("recruiting");
  const [metric, setMetric] = useState<Metric>("new_applicants");
  const [period, setPeriod] = useState<Period>("month");
  const [position, setPosition] = useState("");
  const [teamId, setTeamId] = useState("");
  const [selected, setSelected] = useState<Ranked | null>(null);

  const fn = useServerFn(getCompanyLeaderboard);
  const q = useQuery({
    queryKey: ["leaderboard", metric, period, teamId],
    queryFn: () => fn({ data: { metric, period, role: "", team_id: teamId } }),
    enabled: board === "recruiting",
  });

  const rows = useMemo(() => (q.data?.rows ?? []).filter((row) => !position || row.position_key === position), [q.data?.rows, position]);
  const meId = q.data?.meId;
  const teams = q.data?.teams ?? [];

  // Positional ranking + rank movement (compare current order vs previous-period order).
  const ranked: Ranked[] = useMemo(() => {
    const prevOrder = [...rows].sort((a, b) => (b.prev_total ?? 0) - (a.prev_total ?? 0));
    const prevRank: Record<string, number> = {};
    prevOrder.forEach((r, i) => { prevRank[r.profile_id] = i + 1; });
    return rows.map((r, i) => ({ ...r, rank: i + 1, move: (prevRank[r.profile_id] ?? i + 1) - (i + 1) }));
  }, [rows]);

  return (
    <PortalShell>
      <PageBody>
        <PageHeader title="Leaderboard" description="See who is leading in recruiting. Tap anyone for their summary." />

        <div className="mb-4">
          <SegmentedControl
            size="sm"
            options={[{ value: "recruiting", label: "Recruiting" }, { value: "production", label: "Production" }]}
            value={board}
            onChange={(v) => setBoard(v as Board)}
          />
        </div>

        {board === "production" ? (
          <Panel>
            <EmptyState title="Production leaderboard — coming soon" description="Personal production, policies, and average premium will appear here once production tracking is enabled." />
          </Panel>
        ) : (
          <div className="space-y-3">
            <Toolbar>
              <Select value={metric} onChange={(e) => setMetric(e.target.value as Metric)} className="h-9 w-full text-[13px] sm:hidden" aria-label="Rank by">
                {METRICS.map((m) => <option key={m.key} value={m.key}>Rank by: {m.label}</option>)}
              </Select>
              <SegmentedControl
                className="hidden sm:inline-flex"
                size="sm"
                options={METRICS.map((m) => ({ value: m.key, label: m.label }))}
                value={metric}
                onChange={setMetric}
              />
              <div className="flex w-full flex-col gap-2 sm:ml-auto sm:w-auto sm:flex-row sm:flex-wrap sm:items-center">
                <Select value={period} onChange={(e) => setPeriod(e.target.value as Period)} className="h-9 w-full text-[12.5px] sm:w-auto" aria-label="Period">
                  {PERIODS.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
                </Select>
                <Select value={position} onChange={(e) => setPosition(e.target.value)} className="h-9 w-full text-[12.5px] sm:w-auto" aria-label="Position">
                  <option value="">All positions</option>
                  {Object.entries(POSITION_TITLES).map(([key, title]) => <option key={key} value={key}>{title.label}</option>)}
                </Select>
                <Select value={teamId} onChange={(e) => setTeamId(e.target.value)} className="h-9 w-full text-[12.5px] sm:w-auto" aria-label="Team">
                  <option value="">All teams</option>
                  {teams.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </Select>
              </div>
            </Toolbar>

            {q.isError ? (
              <Panel><ErrorState description="We couldn't load the leaderboard right now." onRetry={() => q.refetch()} /></Panel>
            ) : q.isLoading ? (
              <TableSkeleton rows={8} cols={6} />
            ) : ranked.length === 0 ? (
              <Panel>
                <EmptyState
                  icon={<Trophy size={16} />}
                  title="No results for these filters"
                  description="Try widening the period or clearing the position/team filters to see ranked performance."
                />
              </Panel>
            ) : (
              <>
              <ol aria-label="Top performers" className="grid gap-3 sm:grid-cols-3">
                {ranked.slice(0, 3).map((r) => {
                  const metricValue = metric === "interviews_scheduled" ? r.scheduled_count : metric === "interviews_completed" ? r.completed_count : metric === "promoted" ? r.promoted_count : r.new_count;
                  return (
                    <li key={r.profile_id}>
                      <button type="button" onClick={() => setSelected(r)} className="p-panel p-focus flex w-full items-center gap-3 px-4 py-4 text-left transition-colors hover:[border-color:var(--p-border-strong)]" style={r.rank === 1 ? { borderColor: "var(--p-gold)" } : undefined}>
                        <span className="p-metric w-7 shrink-0 text-[22px] tabular-nums" style={{ color: r.rank === 1 ? "var(--p-gold-hi)" : "var(--p-text-2)" }}>{r.rank}</span>
                        <Avatar name={r.full_name} src={r.avatar_url} size={40} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[14px] font-semibold">{r.full_name || "Unnamed"}</span>
                          <span className="p-muted block truncate text-[12px]">{positionTitle(r.position_key).label}{r.team_name ? ` · ${r.team_name}` : ""}</span>
                        </span>
                        <span className="p-metric shrink-0 text-[18px] tabular-nums">{metricValue}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
              <TableWrap>
                <div className="overflow-x-auto">
                  <Table className="min-w-[720px]">
                    <THead>
                      <TH className="w-10">Rank</TH>
                      <TH>Agent</TH>
                      <TH align="right">Applicants</TH>
                      <TH align="right">Interviews</TH>
                      <TH align="right">Hires</TH>
                      <TH align="right">Activated</TH>
                      <TH align="right">Conv.</TH>
                    </THead>
                    <tbody>
                      {ranked.map((r) => {
                        const isMe = r.profile_id === meId;
                        const topTone = r.rank === 1 ? "var(--p-gold)" : r.rank <= 3 ? "var(--p-text-2)" : "var(--p-text-3)";
                        return (
                          <TR
                            key={r.profile_id}
                            onClick={() => setSelected(r)}
                            className={isMe ? "[background:var(--p-gold-soft)]" : undefined}
                          >
                            <TD>
                              <span
                                className="p-metric text-[15px] tabular-nums"
                                style={{ color: topTone, fontWeight: r.rank === 1 ? 700 : 600 }}
                              >
                                {r.rank}
                              </span>
                            </TD>
                            <TD>
                              <div className="flex min-w-0 items-center gap-2.5">
                                <Avatar name={r.full_name} src={r.avatar_url} size={28} />
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 truncate text-[13.5px] font-medium">
                                    <span className="truncate">{r.full_name || "Unnamed"}</span>
                                    {isMe && <Badge tone="gold">You</Badge>}
                                  </div>
                                  <div className="p-muted truncate text-[12px] capitalize">
                                    {positionTitle(r.position_key).label}{r.team_name ? ` · ${r.team_name}` : ""}
                                  </div>
                                </div>
                              </div>
                            </TD>
                            <TD align="right" className="p-body">{r.new_count}</TD>
                            <TD align="right" className="p-body">{r.completed_count}</TD>
                            <TD align="right" className="p-body">{(r as any).hired_count ?? 0}</TD>
                            <TD align="right" className="p-body">{r.promoted_count}</TD>
                            <TD align="right" className="p-muted">{Math.round(r.conversion * 100)}%</TD>
                          </TR>
                        );
                      })}
                    </tbody>
                  </Table>
                </div>
              </TableWrap>
              </>
            )}
          </div>
        )}
      </PageBody>

      {selected && <ProfileModal row={selected} isMe={selected.profile_id === meId} onClose={() => setSelected(null)} />}
    </PortalShell>
  );
}

function ProfileModal({ row, isMe, onClose }: { row: Ranked; isMe: boolean; onClose: () => void }) {
  const stats: { label: string; value: string }[] = [
    { label: "Rank", value: `#${row.rank}` },
    { label: "New applicants", value: String(row.new_count) },
    { label: "Interviews scheduled", value: String(row.scheduled_count) },
    { label: "Interviews completed", value: String(row.completed_count) },
    { label: "Hires", value: String((row as any).hired_count ?? 0) },
    { label: "Activated agents", value: String(row.promoted_count) },
    { label: "Conversion rate", value: `${Math.round(row.conversion * 100)}%` },
  ];
  return (
    <Modal
      title={row.full_name || "Unnamed"}
      description={<span>{positionTitle(row.position_key).label}{row.team_name ? ` · ${row.team_name}` : ""}{row.manager_name ? ` · Reports to ${row.manager_name}` : ""}</span>}
      onClose={onClose}
      width={440}
      footer={
        <button onClick={onClose} className="p-focus h-9 w-full rounded-[10px] border text-[13.5px] font-semibold transition hover:brightness-[1.08]" style={{ background: "var(--p-raised)", borderColor: "var(--p-border)", color: "var(--p-text)" }}>
          Close
        </button>
      }
    >
      <div className="flex items-center gap-3">
        <Avatar name={row.full_name} src={row.avatar_url} size={48} />
        {isMe && <Badge tone="gold">You</Badge>}
      </div>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {stats.map((s) => (
          <div key={s.label} className="p-panel px-3 py-2.5">
            <div className="p-label uppercase tracking-[0.06em]">{s.label}</div>
            <div className="p-metric mt-1">{s.value}</div>
          </div>
        ))}
      </div>
      <p className="p-muted mt-4">Public performance summary — no private applicant data is shown.</p>
    </Modal>
  );
}
