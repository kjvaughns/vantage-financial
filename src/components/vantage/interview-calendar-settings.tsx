import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, CheckCircle2, Plus, Trash2, Unplug } from "lucide-react";
import { Panel, Button, Field, Input, Select, Badge, ErrorState, TextSkeleton, notify } from "@/components/portal/ui";
import { getInterviewCalendarSettings, saveInterviewCalendar, testInterviewCalendar, disconnectInterviewCalendar, getUnlicensedGroupSettings, saveUnlicensedGroupCalendar, disconnectUnlicensedGroupCalendar } from "@/lib/interview/calendar.functions";
type Audience = "both" | "licensed" | "unlicensed";
type EventForm = { eventSlug: string; format: "one_on_one" | "group"; audience: Audience };
const AUDIENCES: [Audience, string][] = [["both", "Licensed & unlicensed"], ["licensed", "Licensed only"], ["unlicensed", "Unlicensed only"]];
export function InterviewCalendarSettings({ ownerId, showCompanyGroup = false }: { ownerId?: string; showCompanyGroup?: boolean }) {
  const get = useServerFn(getInterviewCalendarSettings);
  const save = useServerFn(saveInterviewCalendar);
  const test = useServerFn(testInterviewCalendar);
  const disconnect = useServerFn(disconnectInterviewCalendar);
  const qc = useQueryClient();
  const queryKey = ["interview-calendar", ownerId ?? "me"];
  const q = useQuery({ queryKey, queryFn: () => get({ data: { ownerId } }), retry: false });
  const blank: EventForm = { eventSlug: "", format: "one_on_one", audience: "both" };
  const [form, setForm] = useState<{ username: string; timezone: string; apiKey: string; events: EventForm[] }>({ username: "", timezone: "America/Chicago", apiKey: "", events: [blank] });
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { if (q.data) setForm({ username: q.data.username, timezone: q.data.timezone, apiKey: "", events: q.data.events.length ? q.data.events : [blank] }); }, [q.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const setEvent = (i: number, patch: Partial<EventForm>) => { setMessage(""); setForm((f) => ({ ...f, events: f.events.map((e, j) => (j === i ? { ...e, ...patch } : e)) })); };
  const ready = !!form.username && form.events.every((e) => e.eventSlug);
  async function act(action: "test" | "save" | "disconnect") {
    if (action === "disconnect" && !window.confirm("Use the company calendar for new applicants? Existing interviews stay on this calendar.")) return;
    setBusy(action); setMessage(""); setError("");
    try {
      if (action === "disconnect") await disconnect({ data: { ownerId } });
      else if (action === "test") await test({ data: { ...form, ownerId } });
      else await save({ data: { ...form, ownerId } });
      setMessage(action === "test" ? "Connection verified. Ready for automatic booking." : action === "save" ? "Calendar saved. Applicants not covered by these events go to the next leader up." : "New applicants will use the company calendar.");
      if (action !== "test") { setForm((f) => ({ ...f, apiKey: "" })); await qc.invalidateQueries({ queryKey }); }
    } catch (e) { setError(e instanceof Error ? e.message : "Could not update calendar."); }
    finally { setBusy(""); }
  }
  return <Panel title={<span className="inline-flex items-center gap-2"><CalendarDays size={17} />Interview scheduling · Cal.com</span>} actions={<Badge tone={q.data?.connected ? "green" : "neutral"}>{q.data?.connected ? "Connected" : "Company calendar"}</Badge>}>
    {q.isPending ? <TextSkeleton lines={3} /> : q.isError ? <ErrorState description={q.error.message} onRetry={() => q.refetch()} /> : <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Cal.com username" hint="cal.com/your-name/interview"><Input value={form.username} onChange={(e) => { setMessage(""); setForm({ ...form, username: e.target.value }); }} placeholder="your-name" /></Field>
        <Field label="Timezone"><Input value={form.timezone} onChange={(e) => setForm({ ...form, timezone: e.target.value })} placeholder="America/Chicago" /></Field>
        <Field label="Cal.com API key" hint={q.data?.connected ? "Stored securely. Leave blank to keep it." : "Cal.com → Settings → Developer → API Keys"}><Input type="password" autoComplete="new-password" value={form.apiKey} onChange={(e) => { setMessage(""); setForm({ ...form, apiKey: e.target.value }); }} placeholder={q.data?.connected ? "Saved key" : "Enter API key"} /></Field>
      </div>
      <div className="space-y-2">
        <div className="p-secondary">Interview events · applicants an event doesn't cover go to the next leader up</div>
        {form.events.map((ev, i) => <div key={i} className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_150px_190px_auto] sm:items-end">
          <Field label={i === 0 ? "Event slug" : undefined}><Input aria-label={`Event slug ${i + 1}`} value={ev.eventSlug} onChange={(e) => setEvent(i, { eventSlug: e.target.value })} placeholder="interview" /></Field>
          <Field label={i === 0 ? "Type" : undefined}><Select aria-label={`Interview type ${i + 1}`} value={ev.format} onChange={(e) => setEvent(i, { format: e.target.value as EventForm["format"] })}><option value="one_on_one">1:1 interview</option><option value="group">Group interview</option></Select></Field>
          <Field label={i === 0 ? "For" : undefined}><Select aria-label={`Who books event ${i + 1}`} value={ev.audience} onChange={(e) => setEvent(i, { audience: e.target.value as Audience })}>{AUDIENCES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</Select></Field>
          {form.events.length > 1 ? <Button variant="ghost" onClick={() => setForm((f) => ({ ...f, events: f.events.filter((_, j) => j !== i) }))} aria-label={`Remove interview event ${i + 1}`}><Trash2 size={15} /></Button> : <span className="hidden sm:block sm:w-9" />}
        </div>)}
      </div>
      {form.events.length < 2 && <Button variant="secondary" onClick={() => setForm((f) => ({ ...f, events: [...f.events, { eventSlug: "", format: "group", audience: f.events[0]?.audience === "licensed" ? "unlicensed" : "licensed" }] }))}><Plus size={15} />Add event</Button>}
      {error && <p role="alert" className="p-secondary">{error}</p>}
      {message && <p role="status" className="p-secondary inline-flex items-center gap-2"><CheckCircle2 size={15} />{message}</p>}
      <div className="flex flex-wrap gap-2">
        <Button variant="secondary" onClick={() => act("test")} disabled={!!busy || !ready}>{busy === "test" ? "Testing…" : "Test connection"}</Button>
        <Button onClick={() => act("save")} disabled={!!busy || !ready}>{busy === "save" ? "Saving…" : "Save calendar"}</Button>
        {q.data?.connected && <Button variant="ghost" onClick={() => act("disconnect")} disabled={!!busy}><Unplug size={15} />Disconnect</Button>}
      </div>
      {showCompanyGroup && <UnlicensedGroupSettings />}
    </div>}
  </Panel>;
}

/** Super-admin only: company-wide group session shown to unlicensed applicants. */
function UnlicensedGroupSettings() {
  const get = useServerFn(getUnlicensedGroupSettings);
  const save = useServerFn(saveUnlicensedGroupCalendar);
  const off = useServerFn(disconnectUnlicensedGroupCalendar);
  const qc = useQueryClient();
  const queryKey = ["unlicensed-group-calendar"];
  const q = useQuery({ queryKey, queryFn: () => get(), retry: false });
  const [slug, setSlug] = useState("");
  const [busy, setBusy] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  useEffect(() => { if (q.data) setSlug(q.data.eventSlug); }, [q.data]);
  async function act(action: "save" | "off") {
    if (action === "off" && !window.confirm("Stop routing unlicensed applicants to the group session? Booked sessions stay on the calendar.")) return;
    setBusy(action); setMessage(""); setError("");
    try {
      if (action === "save") await save({ data: { eventSlug: slug } }); else await off();
      setMessage(action === "save" ? "Unlicensed applicants will now book the group session." : "Unlicensed applicants will use their team's interview calendar.");
      await qc.invalidateQueries({ queryKey });
    } catch (e) { setError(e instanceof Error ? e.message : "Could not update the group session."); }
    finally { setBusy(""); }
  }
  return <div className="space-y-3 border-t border-white/10 pt-4">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2"><span className="min-w-0 font-medium">Company unlicensed group session</span><Badge tone={q.data?.connected ? "green" : "neutral"}>{q.data?.connected ? "On" : "Off"}</Badge></div>
    {q.isPending ? <TextSkeleton lines={2} /> : q.isError ? <ErrorState description={q.error.message} onRetry={() => q.refetch()} /> : <div className="space-y-3">
      <p className="p-secondary">Backup for unlicensed applicants no leader's event covers. Uses a seated event on the company Cal.com account.</p>
      <Field label="Group event slug" hint="cal.com/kjvaughns/your-slug"><Input value={slug} onChange={(e) => { setMessage(""); setSlug(e.target.value); }} placeholder="unlicensed-group" /></Field>
      {error && <p role="alert" className="p-secondary">{error}</p>}
      {message && <p role="status" className="p-secondary inline-flex items-center gap-2"><CheckCircle2 size={15} />{message}</p>}
      <div className="flex flex-wrap gap-2">
        <Button onClick={() => act("save")} disabled={!!busy || !slug.trim()}>{busy === "save" ? "Saving…" : "Save group session"}</Button>
        {q.data?.connected && <Button variant="ghost" onClick={() => act("off")} disabled={!!busy}><Unplug size={15} />Turn off</Button>}
      </div>
    </div>}
  </div>;
}
