import { InterviewTextDialog } from "@/components/vantage/interview-text-dialog";
import { LicensingDatePicker } from "@/components/vantage/licensing-date-picker";
import { interviewText, type InterviewTextKind } from "@/lib/interview-text";
import { AgentContractsPanel } from "@/components/vantage/contracting";
import { ApplicantTrainingPanel } from "@/components/vantage/training-panel";
import { changeUpline, getHierarchyOptions } from "@/lib/hierarchy.functions";
import { agencyDetailLines } from "@/lib/agency-questions";
import { Link } from "@tanstack/react-router";
import { formatPhone, phoneHref } from "@/lib/phone";
import { interviewBookingLocked } from "@/lib/interview-eligibility";
import { applicantAge, routesToInsuraCloud } from "@/lib/applicant-birth-date";
import { instagramLabel, instagramUrl } from "@/lib/instagram";
import { useEffect, useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, ChevronLeft, ChevronRight, Copy, Mail, X, MessageSquare, Phone, ClipboardList, MoreHorizontal, StickyNote } from "lucide-react";
import {
  getMe,
  getApplicant,
  updateApplicant,
  updateApplicantStage,
  addApplicantNote,
  logApplicantActivity,
  setOverviewStatus,
  setInterviewConfirmation,
  sendFollowUpEmail,
  setDiscordConfirmed,
  setCourseConfirmed,
  listAssignableUsers,
  listUplineLeaders,
  sendApplicantEmail,
  setApplicantExam,
  markExamResult,
  startApplicantFollowUp,
  markApplicantContacted,
} from "@/lib/portal.functions";
import { interviewConfirmationError, interviewTime } from "@/lib/interview-confirmation";
import { adjacentStageId, PRIORITIES, PRIORITY_LABELS, priorityOf } from "@/lib/applicant-pipeline";
import { fillTemplate } from "@/lib/emails/catalog";
import { composerTemplates } from "@/lib/email/catalog";
import { listEmailHistory } from "@/lib/email.functions";
import { sendApplicantEmail as sendBrandedApplicantEmail } from "@/lib/email.functions";
import { getInvitableContext, promoteApplicantToAgent } from "@/lib/invitations.functions";
import { AssignContractingLinkModal } from "@/components/vantage/assign-contracting-link-modal";
import {
  getOnboardingContent,
  setAgentOnboardingStep,
  type OnboardingStepRow,
} from "@/lib/onboarding-content.functions";
import {
  ONBOARDING_STEP_ORDER,
  ONBOARDING_STEP_LABELS,
} from "@/lib/onboarding";
import {
  recruitingStatusLabel,
  recruitingStatusTone,
  isClosedRecruitingStatus,
} from "@/lib/recruiting";
import {
  Panel,
  Button,
  Badge,
  Textarea,
  Select,
  Input,
  Field,
  Modal,
  Tabs,
  Checkbox,
  Skeleton,
  CardSkeleton,
  ErrorState,
  EmptyState,
  notify,
  SegmentedControl,
  ListSkeleton,
} from "@/components/portal/ui";

/* -------------------------------------------------------------------------- */
/* Manual activity types                                                      */
/* -------------------------------------------------------------------------- */

const ACTIVITY_TYPES: { value: string; label: string }[] = [
  { value: "called", label: "Called" },
  { value: "no_answer", label: "No Answer" },
  { value: "left_voicemail", label: "Left Voicemail" },
  { value: "text_sent", label: "Text Sent" },
  { value: "email_sent", label: "Email Sent" },
  { value: "spoke_with", label: "Spoke With Applicant" },
  { value: "interview_scheduled", label: "Interview Scheduled" },
  { value: "interview_completed", label: "Interview Completed" },
  { value: "follow_up_scheduled", label: "Follow Up Scheduled" },
  { value: "evaluation_completed", label: "Evaluation Completed" },
  { value: "licensing_update", label: "Licensing Update" },
  { value: "onboarding_started", label: "Onboarding Started" },
  { value: "training_started", label: "Training Started" },
  { value: "hired", label: "Hired" },
  { value: "terminated", label: "Terminated" },
  { value: "other", label: "Other" },
];

const EVENT_LABELS: Record<string, string> = {
  application_submitted: "Application submitted",
  evaluation_submitted: "Evaluation submitted",
  appointment_scheduled: "Appointment scheduled",
  overview_updated: "Overview updated",
  interview_confirmation: "Interview confirmation",
  follow_up_sent: "Follow-up sent",
  discord_updated: "Discord confirmation",
  stage_changed: "Stage changed",
  record_updated: "Record updated",
  note: "Note",
  manual_applicant_created: "Applicant created",
  promoted_to_agent: "Promoted to agent",
  ...Object.fromEntries(ACTIVITY_TYPES.map((t) => [t.value, t.label])),
};
function eventLabel(t: string) {
  return EVENT_LABELS[t] ?? t.replace(/_/g, " ");
}

/* -------------------------------------------------------------------------- */
/* Datetime helpers (ISO <-> <input type=datetime-local>)                     */
/* -------------------------------------------------------------------------- */

function isoToLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
function localInputToIso(v: string): string | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/* -------------------------------------------------------------------------- */
/* ApplicantRecord — shared by the drawer and the full page                   */
/* -------------------------------------------------------------------------- */

export function ApplicantRecord({
  applicantId,
  variant = "page",
  onClose,
  initialText,
}: {
  applicantId: string;
  variant?: "page" | "drawer";
  onClose?: () => void;
  initialText?: InterviewTextKind | undefined;
}) {
  const qc = useQueryClient();
  const fetchMe = useServerFn(getMe);
  const meQ = useQuery({ queryKey: ["me"], queryFn: () => fetchMe() });
  const [textKind, setTextKind] = useState<InterviewTextKind | null>(initialText ?? null);
  useEffect(() => { setTextKind(initialText ?? null); }, [applicantId, initialText]);
  const fetchOne = useServerFn(getApplicant);
  const saveFn = useServerFn(updateApplicant);
  const changeStage = useServerFn(updateApplicantStage);
  const markContactedFn = useServerFn(markApplicantContacted);
  const markContacted = () => { markContactedFn({ data: { id: applicantId } }).then(invalidate).catch(() => {}); };
  const addNote = useServerFn(addApplicantNote);
  const setOverview = useServerFn(setOverviewStatus);
  const confirmInterview = useServerFn(setInterviewConfirmation);
  const usersFn = useServerFn(listAssignableUsers);
  const leadersFn = useServerFn(listUplineLeaders);
  const hierarchyFn = useServerFn(getHierarchyOptions);
  const changeUplineFn = useServerFn(changeUpline);
  const hierarchyQ = useQuery({ queryKey: ["hierarchy-options"], queryFn: () => hierarchyFn() });

  const recordQ = useQuery({
    queryKey: ["applicant", applicantId],
    queryFn: () => fetchOne({ data: { id: applicantId } }),
  });
  const { data, isLoading } = recordQ;
  const usersQ = useQuery({ queryKey: ["assignable-users"], queryFn: () => usersFn() });
  const leadersQ = useQuery({ queryKey: ["upline-leaders"], queryFn: () => leadersFn() });

  const a = data?.applicant as any;
  const currentStage = data?.stages.find((s) => s.id === a?.current_stage_id);

  const invalidate = () => Promise.all([
    qc.invalidateQueries({ queryKey: ["applicant", applicantId] }),
    qc.invalidateQueries({ queryKey: ["applicants"] }),
    qc.invalidateQueries({ queryKey: ["dashboard"] }),
    qc.invalidateQueries({ queryKey: ["calendar"] }),
  ]);

  async function save(patch: Record<string, unknown>) {
    try {
      await saveFn({ data: { id: applicantId, ...(patch as any) } });
      invalidate();
    } catch (e) {
      notify.error("Couldn't save that change", "Please check the value and try again.");
    }
  }

  const [noShowOpen, setNoShowOpen] = useState(false);
  const confirmationMutation = useMutation({
    mutationFn: confirmInterview,
    onSuccess: async () => { await invalidate(); setNoShowOpen(false); },
  });
  const overviewMutation = useMutation({
    mutationFn: setOverview,
    onSuccess: invalidate,
    onError: (error) => notify.error("Couldn't update interview status", error.message),
  });

  const [note, setNote] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [promoteOpen, setPromoteOpen] = useState(false);
  const [logOpen, setLogOpen] = useState(false);
  const [emailOpen, setEmailOpen] = useState(false);
  const [linkPromptOpen, setLinkPromptOpen] = useState(false);
  const [noteOpen, setNoteOpen] = useState(false);
  const [adminOpen, setAdminOpen] = useState<null | "edit" | "assign" | "interview" | "exam" | "followup">(null);

  async function onStage(stageId: string) {
    try {
      if (stageId === "independent") {
        if (!window.confirm("This sends the independent agent email with the InsuraCloud signup and Discord links. Continue?")) return;
        await saveFn({ data: { id: applicantId, recruiting_status: "independent" } });
        invalidate();
        return;
      }
      if (stageId === "declined") {
        await saveFn({ data: { id: applicantId, recruiting_status: "declined" } });
        invalidate();
        return;
      }
      await changeStage({ data: { id: applicantId, stage_id: stageId } });
      if (a?.recruiting_status === "declined" || a?.recruiting_status === "independent") {
        await saveFn({ data: { id: applicantId, recruiting_status: "pending" } });
      }
      invalidate();
      const target = data?.stages.find((s) => s.id === stageId);
      if (target?.slug === "onboarding" && !a?.assigned_agentlink_link_id) {
        setLinkPromptOpen(true);
      }
    } catch (e) {
      notify.error("Couldn't move them to that stage", "Please try again in a moment.");
    }
  }
  function onOverview(field: "scheduled" | "completed", value: boolean) {
    overviewMutation.mutate({ data: { id: applicantId, field, value } });
  }
  async function onAddNote() {
    if (!note.trim()) return;
    setSavingNote(true);
    try {
      await addNote({ data: { id: applicantId, note: note.trim() } });
      setNote("");
      invalidate();
    } finally {
      setSavingNote(false);
    }
  }

  const Wrapper = variant === "drawer" ? DrawerShell : PageShell;
  const [tab, setTab] = useState<"overview" | "activity" | "emails" | "evaluation" | "training" | "contracts">("overview");

  if (recordQ.isError) {
    return (
      <Wrapper onClose={onClose} title="Applicant">
        <ErrorState
          title="Couldn't load this applicant"
          description="Their record didn't load. Check your connection and try again."
          onRetry={() => recordQ.refetch()}
        />
      </Wrapper>
    );
  }

  if (isLoading || !a) {
    return (
      <Wrapper onClose={onClose} title="Loading applicant">
        <div className="space-y-4">
          <Skeleton className="h-6 w-40" />
          <div className="flex gap-2">
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-8 w-20" />
            <Skeleton className="h-8 w-24" />
          </div>
          <CardSkeleton lines={5} />
          <CardSkeleton lines={3} />
        </div>
      </Wrapper>
    );
  }

  const fullName = `${a.first_name ?? ""} ${a.last_name ?? ""}`.trim() || "Applicant";
  const followUp = a.next_follow_up_at ? new Date(a.next_follow_up_at) : null;
  const closed = isClosedRecruitingStatus(a.recruiting_status);
  const initials = `${(a.first_name ?? "").charAt(0)}${(a.last_name ?? "").charAt(0)}`.toUpperCase() || "?";
  const residentState = a.resident_state ?? a.state ?? null;
  const daysInStage = a.stage_entered_at ? Math.max(0, Math.floor((Date.now() - new Date(a.stage_entered_at).getTime()) / 86400000)) : null;
  const interviewAt = interviewTime(a);
  const interviewCompleted = !!a.overview_completed_at || currentStage?.slug === "interview-completed";
  const confirmationDisabledReason = interviewConfirmationError(a, interviewCompleted);
  const agentName = [meQ.data?.profile?.first_name, meQ.data?.profile?.last_name].filter(Boolean).join(" ");
  const bookingDraftError = interviewText("booking", a, agentName).error;
  const sameDayDraftError = interviewText("same_day", a, agentName).error;
  const draft = textKind ? interviewText(textKind, a, agentName) : null;
  const confirmationControls = (readOnly = false) => (
    <div className="space-y-3" data-testid="interview-confirmations">
      {textKind && draft && <InterviewTextDialog kind={textKind} phone={a.phone} text={draft.text} error={closed ? "This applicant is closed." : confirmationDisabledReason || draft.error} onClose={() => setTextKind(null)} />}
      <div className="p-label">Interview confirmations</div>
      <p className="p-muted text-[13px]">These mean the applicant said they will attend—not that they attended or received a message.</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <Checkbox label="Booking confirmation" checked={!!a.interview_booking_confirmed_at}
          disabled={readOnly || closed || !!confirmationDisabledReason || confirmationMutation.isPending}
          onChange={(value) => confirmationMutation.mutate({ data: { id: applicantId, action: "booking", value } })} />
        <Button size="sm" variant="ghost" aria-label="Text booking confirmation" title={bookingDraftError ?? undefined} disabled={readOnly || closed || !!confirmationDisabledReason || !!bookingDraftError} onClick={() => setTextKind("booking")}>Text</Button></div>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <Checkbox label="Same-day confirmation" checked={!!a.interview_same_day_confirmed_at}
          disabled={readOnly || closed || !!confirmationDisabledReason || confirmationMutation.isPending}
          onChange={(value) => confirmationMutation.mutate({ data: { id: applicantId, action: "same_day", value } })} />
        <Button size="sm" variant="ghost" aria-label="Text same-day confirmation" title={sameDayDraftError ?? undefined} disabled={readOnly || closed || !!confirmationDisabledReason || !!sameDayDraftError} onClick={() => setTextKind("same_day")}>Text</Button></div>
      </div>
      {!readOnly && interviewAt && bookingDraftError && <p className="p-muted text-[13px]">{bookingDraftError}</p>}
      {!readOnly && !interviewAt && <p className="p-muted text-[13px]">Schedule the interview before confirming attendance.</p>}
      {readOnly && <p className="p-muted text-[13px]">Saved confirmations from before the interview. These are now read-only.</p>}
      {confirmationMutation.isPending && <p className="p-muted text-[13px]" role="status">Saving interview change…</p>}
      {confirmationMutation.isError && <p className="text-[13px]" role="alert">{confirmationMutation.error.message}</p>}
      {!readOnly && !closed && interviewAt && !interviewCompleted && a.recruiting_status !== "no_show" && (
        <Button size="sm" disabled={confirmationMutation.isPending} onClick={() => { confirmationMutation.reset(); setNoShowOpen(true); }}>Mark No Show</Button>
      )}
    </div>
  );
  const recruiterName = (usersQ.data?.users ?? []).find((u) => u.id === a.assigned_recruiter_id)?.name ?? null;
  const uplineId = a.upline_override_id ?? a.assigned_manager_id;
  const uplineName = hierarchyQ.data?.leaders?.find((l) => l.id === uplineId)?.name
    ?? leadersQ.data?.users.find((u) => u.id === uplineId)?.name ?? null;
  const sourceLabel = ({ referral_link: "Referral link", manual: "Named a recruiter", self: "On their own" } as Record<string, string>)[a.referral_source] ?? a.referral_source ?? null;
  const lastContacted = a.last_contacted_at
    ? (() => { const d = Math.max(0, Math.floor((Date.now() - new Date(a.last_contacted_at).getTime()) / 86400000)); return d === 0 ? "Today" : `${d} day${d === 1 ? "" : "s"} ago`; })()
    : "Never";
  const priority = priorityOf(a.priority);
  const age = a.date_of_birth ? applicantAge(a.date_of_birth) : null;
  const showExam = !a.licensed && !closed;

  // The single most relevant next action for the stage card.
  const action: { text: string; button?: { label: string; onClick: () => void } } = closed
    ? { text: a.recruiting_status === "independent" ? "Hired as an independent agent through InsuraCloud." : "This applicant is closed. Change the stage to reopen them." }
    : !interviewCompleted && interviewBookingLocked(a)
      ? { text: "They can't cover the licensing cost yet, so they can't book an interview. Unlock it when they're ready.", button: { label: "Unlock interview booking", onClick: () => save({ licensing_cost_ready: true }) } }
    : !interviewAt && !interviewCompleted
      ? { text: "Book their interview.", button: { label: "Mark interview scheduled", onClick: () => onOverview("scheduled", true) } }
      : !interviewCompleted
        ? { text: "Interview is booked. Mark it complete once it happens.", button: { label: "Mark interview complete", onClick: () => onOverview("completed", true) } }
        : !a.portal_profile_id
          ? { text: a.promoted_to_agent_at ? "Their portal invitation is pending." : "Promote them to agent to start onboarding.", button: a.promoted_to_agent_at ? undefined : { label: "Promote to Agent", onClick: () => setPromoteOpen(true) } }
          : !a.assigned_agentlink_link_id
            ? { text: "Assign their AgentLink contracting link.", button: { label: "Assign contracting link", onClick: () => setLinkPromptOpen(true) } }
            : showExam && !a.exam_date
              ? { text: "Help them schedule their state exam." }
              : { text: "Follow their onboarding and training progress.", button: { label: "Open training", onClick: () => setTab("training") } };

  const menuItems: { label: string; onClick: () => void }[] = [
    { label: "Edit applicant info", onClick: () => setAdminOpen("edit") },
    { label: "Recruiter, upline & priority", onClick: () => setAdminOpen("assign") },
    { label: a.assigned_agentlink_link_id ? "Change contracting link" : "Assign contracting link", onClick: () => setLinkPromptOpen(true) },
    ...(!a.portal_profile_id && !a.promoted_to_agent_at ? [{ label: "Promote to Agent", onClick: () => setPromoteOpen(true) }] : []),
    { label: "Interview status", onClick: () => setAdminOpen("interview") },
    ...(a.licensed ? [{ label: "State exam", onClick: () => setAdminOpen("exam") }] : []),
    { label: "Send pre-licensing follow-up", onClick: () => setAdminOpen("followup") },
    { label: "Log activity", onClick: () => setLogOpen(true) },
  ];

  return (
    <Wrapper onClose={onClose} title={fullName}>
      <div className="space-y-4">
        {/* 1. Compact header */}
        <div className="space-y-3">
          <div className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-start gap-3">
            <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-[14px] font-semibold" style={{ background: "var(--p-gold-soft)", color: "var(--p-gold-hi)" }} aria-hidden>
              {initials}
            </div>
            <div className="min-w-0">
              <div className="p-muted truncate text-[12.5px]">
                {[residentState, `Applied ${new Date(a.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`].filter(Boolean).join(" · ")}
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                <Badge tone={a.licensed ? "green" : "neutral"}>{a.licensed ? "Licensed" : "Not licensed"}</Badge>
                {closed ? (
                  <Badge tone={recruitingStatusTone(a.recruiting_status)}>{recruitingStatusLabel(a.recruiting_status)}</Badge>
                ) : currentStage ? (
                  <Badge tone="gold">{currentStage.name}</Badge>
                ) : null}
                {a.recruiting_status === "no_show" && <Badge tone="red">No Show</Badge>}
                {priority && <Badge tone={priority === "hot" ? "red" : priority === "warm" ? "amber" : "blue"}>{PRIORITY_LABELS[priority]}</Badge>}
                {a.portal_profile_id && <Badge tone="green">Portal active</Badge>}
              </div>
            </div>
            <MoreMenu items={menuItems} />
          </div>
          <div className="grid grid-cols-4 gap-1.5">
            <QuickAction onClick={markContacted} href={phoneHref(a.phone) ? `tel:${phoneHref(a.phone)}` : undefined} label="Call" icon={<Phone size={14} aria-hidden />} />
            <QuickAction onClick={markContacted} href={phoneHref(a.phone) ? `sms:${phoneHref(a.phone)}` : undefined} label="Text" icon={<MessageSquare size={14} aria-hidden />} />
            <Button className="w-full" variant="secondary" size="sm" onClick={() => { markContacted(); setEmailOpen(true); }} disabled={!a.email}>
              <Mail size={14} aria-hidden /> Email
            </Button>
            <Button className="w-full" variant="secondary" size="sm" onClick={() => setNoteOpen(true)}>
              <StickyNote size={14} aria-hidden /> Add note
            </Button>
          </div>
        </div>

        {/* 2. Current stage and next action */}
        <section className="p-panel space-y-3 px-4 py-3.5" style={{ borderColor: closed ? undefined : "color-mix(in oklab, var(--p-gold) 45%, var(--p-border))" }}>
          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-end gap-3">
            <div className="min-w-0">
              <div className="p-label mb-1">Current stage</div>
              <Select aria-label="Stage" value={a.recruiting_status === "declined" || a.recruiting_status === "independent" ? a.recruiting_status : a.current_stage_id ?? ""} onChange={(e) => onStage(e.target.value)}>
                {(data?.stages ?? []).map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
                <option value="declined">Not Hired / Declined</option>
                <option value="independent">Hired – Independent (InsuraCloud)</option>
              </Select>
            </div>
            <div className="p-muted shrink-0 pb-2 text-[12.5px]">{daysInStage === null ? "" : `${daysInStage} day${daysInStage === 1 ? "" : "s"} in stage`}</div>
          </div>

          {!closed && interviewAt && (
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-[10px] px-3 py-2.5 text-[13px]" style={{ background: "var(--p-raised)" }}>
              <div className="min-w-0">
                <div className="p-label mb-0.5">{interviewCompleted ? "Interview completed" : "Interview"}</div>
                <div className="truncate font-medium">{new Date(interviewAt).toLocaleString(undefined, { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</div>
              </div>
              {a.confirmation_token && !interviewCompleted && (
                <a className="p-focus shrink-0 rounded-[10px]" href={`/reschedule/${encodeURIComponent(a.confirmation_token)}`} target="_blank" rel="noreferrer noopener">
                  <Button variant="ghost" size="sm" tabIndex={-1}>Reschedule</Button>
                </a>
              )}
            </div>
          )}

          {!interviewCompleted && confirmationControls()}

          <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
            <div className="min-w-0 text-[13.5px]"><span className="p-label mr-2" style={{ color: "var(--p-gold-hi)" }}>Next</span>{action.text}</div>
            {action.button && <Button className="shrink-0" variant="primary" size="sm" onClick={action.button.onClick}>{action.button.label}</Button>}
          </div>
        </section>

        {/* Stage-specific tools, only when relevant */}
        {showExam && (a.overview_completed_at || a.hired_at || a.exam_date) && <StateExamCard applicant={a} onDone={invalidate} />}
        {currentStage?.slug === "onboarding" && <OnboardingProgressCard steps={a.onboarding_steps} applicantId={a.id} />}
        {!a.licensed && (a.hired_at || a.course_confirmed_at || a.recruiting_status === "hired") && (
          <CourseEnrollmentCard applicantId={applicantId} confirmedAt={a.course_confirmed_at ?? null} onChange={invalidate} />
        )}
        {!a.licensed && a.hired_at && <DiscordCard applicantId={applicantId} confirmed={!!a.discord_confirmed} onChange={invalidate} />}

        {/* 3. Tabs */}
        <Tabs
          value={tab}
          onChange={setTab}
          tabs={[
            { value: "overview", label: "Overview" },
            { value: "activity", label: "Activity", count: (data?.activities ?? []).length },
            { value: "emails", label: "Emails" },
            { value: "training", label: "Training" },
            { value: "evaluation", label: "Evaluation", count: (data?.evaluations ?? []).length },
          ]}
        />

        {/* 4. Overview */}
        {tab === "overview" && (
          <div className="p-panel divide-y" style={{ borderColor: "var(--p-border)" }}>
            <InfoSection title="Contact">
              {a.licensing_follow_up_date && <InfoRow label="Licensing cost follow-up" value={new Date(`${a.licensing_follow_up_date}T00:00:00`).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })} />}
              <InfoRow label="Phone" value={a.phone ? formatPhone(a.phone) : null} />
              <InfoRow label="Email" value={a.email} />
              <InfoRow label="Location" value={[a.city, residentState].filter(Boolean).join(", ") || null} />
              {a.npn && <InfoRow label="NPN" value={a.npn} />}
              {a.instagram_handle && (
                <InfoRow label="Instagram" value={<a href={instagramUrl(a.instagram_handle)} target="_blank" rel="noreferrer noopener" className="text-[var(--p-gold)] hover:underline">{instagramLabel(a.instagram_handle)}</a>} />
              )}
            </InfoSection>
            <InfoSection title="Recruiting" action={<button type="button" className="p-focus rounded text-[12px] text-[var(--p-gold)] hover:underline" onClick={() => setAdminOpen("assign")}>Edit</button>}>
              <InfoRow label="Recruiter" value={recruiterName} />
              <InfoRow label="Upline" value={uplineName ? `${uplineName}${a.upline_override_id ? "" : " (automatic)"}` : null} />
              <InfoRow label="Source" value={[sourceLabel, data?.referringRecruiterName ?? a.referred_by_name].filter(Boolean).join(" · ") || null} />
              <InfoRow label="Last contacted" value={lastContacted} />
              <InfoRow label="Next follow-up" value={followUp ? <span className="inline-flex flex-wrap items-center gap-1.5">{followUp.toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}{followUp.getTime() < Date.now() && <Badge tone="red">Overdue</Badge>}</span> : null} />
            </InfoSection>
            <details className="group">
              <summary className="p-focus flex cursor-pointer list-none items-center justify-between px-4 py-3 text-[13px] font-semibold">
                Application details
                <ChevronRight size={15} className="transition-transform group-open:rotate-90" aria-hidden />
              </summary>
              <div className="space-y-2 px-4 pb-4">
                <InfoRow label="Date of birth" value={a.date_of_birth ? <span className="inline-flex flex-wrap items-center gap-1.5">{new Date(`${a.date_of_birth}T00:00:00`).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}{age !== null && ` (age ${age})`}{routesToInsuraCloud(a.date_of_birth) && <Badge tone="amber">36+ · Independent route</Badge>}</span> : null} />
                <InfoRow label="Address" value={[a.address, a.city, residentState, a.zip].filter(Boolean).join(", ") || null} />
                <InfoRow label="Work authorized" value={a.work_authorized === true ? "Yes" : a.work_authorized === false ? "No" : null} />
                <InfoRow label="Licensing status" value={a.licensing_status || (a.licensed ? "Licensed" : "Not licensed yet")} />
                {!a.licensed && <InfoRow label="Can cover licensing cost" value={a.licensing_cost_ready === true ? "Yes" : a.licensing_cost_ready === false ? <Badge tone="amber">Not yet · interview locked</Badge> : "Not asked"} />}
                <InfoRow label="Watched video" value={a.vsl_watched_at ? new Date(a.vsl_watched_at).toLocaleDateString() : "Not yet"} />
                {a.referral_landing_url && <InfoRow label="Landing page" value={<span className="block truncate">{a.referral_landing_url}</span>} />}
                {(a as any).applicant_type === "agency" && <>
                  <InfoRow label="Agency track" value={({ launch_pad: "Legacy Launch Pad", builder: "Builder", owner: "Owner" } as Record<string, string>)[(a as any).agency_track] ?? null} />
                  {(a as any).agency_name && <InfoRow label="Agency name" value={(a as any).agency_name} />}
                  {(a as any).team_size && <InfoRow label="Team size" value={(a as any).team_size} />}
                  {(a as any).monthly_production && <InfoRow label="Monthly production" value={(a as any).monthly_production} />}
                  {(a as any).agency_track === "builder" && <InfoRow label="Looking for" value={[...((a as any).builder_priorities ?? []), (a as any).builder_priority_other].filter(Boolean).join(", ") || null} />}
                  {(a as any).current_imo && <InfoRow label="Current agency / IMO" value={(a as any).current_imo} />}
                  {(a as any).agency_bottleneck && <InfoRow label="Current bottleneck" value={(a as any).agency_bottleneck} />}
                  {(a as any).agency_help_needed && <InfoRow label="Needs help with" value={(a as any).agency_help_needed} />}
                  {(a as any).agency_goals && <InfoRow label="Goals" value={(a as any).agency_goals} />}
                  {agencyDetailLines((a as any).agency_track, (a as any).agency_details).map((line) => {
                    const i = line.indexOf(": ");
                    return <InfoRow key={line} label={line.slice(0, i)} value={line.slice(i + 2)} />;
                  })}
                </>}
                {a.why_text && (
                  <div className="pt-1">
                    <div className="p-label mb-1">Why Vantage</div>
                    <p className="p-body leading-relaxed whitespace-pre-wrap">{a.why_text}</p>
                  </div>
                )}
              </div>
            </details>
            <InfoSection title="Recent activity" action={(data?.activities ?? []).length > 0 ? <button type="button" className="p-focus rounded text-[12px] text-[var(--p-gold)] hover:underline" onClick={() => setTab("activity")}>View all</button> : undefined}>
              {(data?.activities ?? []).length === 0 ? (
                <p className="p-muted text-[13px]">No activity yet.</p>
              ) : (
                <ul className="space-y-2 text-[13px]">
                  {(data?.activities ?? []).slice(0, 3).map((act: any) => (
                    <li key={act.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3">
                      <span className="min-w-0 truncate"><span className="font-medium">{eventLabel(act.event_type)}</span>{act.summary ? <span className="p-muted"> — {act.summary}</span> : ""}</span>
                      <span className="p-muted shrink-0">{new Date(act.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span>
                    </li>
                  ))}
                </ul>
              )}
            </InfoSection>
          </div>
        )}

        {tab === "emails" && <ApplicantEmailHistory applicantId={applicantId} />}
        {tab === "training" && (
          <div className="space-y-4">
            <ApplicantTrainingPanel applicantId={applicantId} />
            {a.portal_profile_id && <AgentContractsPanel profileId={a.portal_profile_id} />}
          </div>
        )}

        {tab === "evaluation" && (
        <div className="space-y-4">
        {(data?.evaluations ?? []).length === 0 && (
          <Panel>
            <EmptyState
              title="No evaluation yet"
              description="Once they complete the Vantage evaluation, their answers and guidance score appear here."
            />
          </Panel>
        )}
        {(data?.evaluations ?? []).length > 0 &&
          data!.evaluations.map((ev: any) => (
            <Panel
              key={ev.id}
              title="Evaluation"
              description={`Submitted ${new Date(ev.created_at).toLocaleDateString()}`}
              actions={
                typeof ev.score === "number" ? (
                  <Badge tone={ev.score >= 70 ? "green" : ev.score >= 45 ? "amber" : "red"}>
                    Score {ev.score}/100
                  </Badge>
                ) : undefined
              }
            >
              <div className="grid gap-2 text-[13px] sm:grid-cols-2">
                {Object.entries((ev.answers as Record<string, any>) ?? {})
                  .filter(([k, v]) => !k.startsWith("_") && String(v ?? "").trim() !== "")
                  .map(([k, v]) => (
                    <div key={k} className="rounded-[10px] border p-2.5" style={{ borderColor: "var(--p-border)", background: "var(--p-raised)" }}>
                      <div className="p-label mb-1">{evalFieldLabel(k)}</div>
                      <div className="p-body whitespace-pre-wrap">{String(v)}</div>
                    </div>
                  ))}
              </div>
              <p className="p-muted mt-3 text-[11.5px]">Internal score is guidance only — it never approves or rejects anyone.</p>
            </Panel>
          ))}
        </div>
        )}

        {/* Activity timeline */}
        {tab === "activity" && (
        <Panel
          title="Activity timeline"
          actions={<Button variant="secondary" size="sm" onClick={() => setLogOpen(true)}>Log activity</Button>}
          bodyClassName={(data?.activities ?? []).length === 0 ? undefined : "p-0"}
        >
          {(data?.activities ?? []).length === 0 ? (
            <EmptyState
              title="No activity yet"
              description="Calls, texts, emails, stage changes and notes all land here so the whole history stays in one place."
              action={
                <Button size="sm" variant="secondary" onClick={() => setLogOpen(true)}>
                  Log activity
                </Button>
              }
            />
          ) : (
            <div>
              {(data?.activities ?? []).map((act: any) => (
                <div
                  key={act.id}
                  className="flex gap-3 border-b px-4 py-3 last:border-b-0"
                  style={{ borderColor: "var(--p-border)" }}
                >
                  <span
                    className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full"
                    style={{ background: "var(--p-gold)" }}
                    aria-hidden
                  />
                  <div className="min-w-0 flex-1">
                    <div className="p-body font-medium">{eventLabel(act.event_type)}</div>
                    {act.summary && <div className="p-secondary mt-0.5">{act.summary}</div>}
                    {act.data?.notes && (
                      <div className="p-secondary mt-0.5 whitespace-pre-wrap">{act.data.notes}</div>
                    )}
                    <div className="p-muted mt-1 text-[11.5px]">
                      {new Date(act.created_at).toLocaleString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Panel>
        )}
      </div>

      {noteOpen && (
        <Modal
          title="Add a note"
          onClose={() => setNoteOpen(false)}
          footer={<>
            <Button variant="ghost" onClick={() => setNoteOpen(false)}>Cancel</Button>
            <Button variant="primary" loading={savingNote} disabled={!note.trim()} onClick={async () => { await onAddNote(); setNoteOpen(false); }}>Save note</Button>
          </>}
        >
          <Textarea rows={4} autoFocus placeholder="What happened on the last touchpoint?" value={note} onChange={(e) => setNote(e.target.value)} />
        </Modal>
      )}
      {adminOpen === "edit" && (
        <Modal title="Edit applicant info" onClose={() => setAdminOpen(null)} width={620}>
          <div key={a.updated_at} className="grid gap-3 sm:grid-cols-2">
            <EditText label="First name" defaultValue={a.first_name ?? ""} onSave={(v) => save({ first_name: v })} />
            <EditText label="Last name" defaultValue={a.last_name ?? ""} onSave={(v) => save({ last_name: v })} />
            <EditText label="Email" type="email" defaultValue={a.email ?? ""} onSave={(v) => save({ email: v })} />
            <EditText label="Phone" defaultValue={formatPhone(a.phone)} onSave={(v) => save({ phone: v ? formatPhone(v) : null })} />
            <EditText label="Date of birth" type="date" defaultValue={a.date_of_birth ?? ""} onSave={(v) => save({ date_of_birth: v || null })} />
            <EditText label="NPN" defaultValue={a.npn ?? ""} onSave={(v) => save({ npn: v || null })} />
            <EditText label="Street address" defaultValue={a.address ?? ""} onSave={(v) => save({ address: v || null })} />
            <EditText label="City" defaultValue={a.city ?? ""} onSave={(v) => save({ city: v || null })} />
            <EditText label="Resident state" defaultValue={a.resident_state ?? a.state ?? ""} onSave={(v) => save({ resident_state: v || null })} />
            <EditText label="ZIP" defaultValue={a.zip ?? ""} onSave={(v) => save({ zip: v || null })} />
            <EditSelectField
              label="Licensing status"
              value={a.licensing_status || (a.licensed ? "licensed" : "")}
              onChange={(v) => save({ licensing_status: v || null, licensed: v === "licensed" })}
            >
              <option value="">Not set</option>
              <option value="unlicensed">Unlicensed</option>
              <option value="licensed">Licensed</option>
            </EditSelectField>
            {!a.licensed && <EditSelectField
              label="Can cover licensing cost"
              value={a.licensing_cost_ready === true ? "yes" : a.licensing_cost_ready === false ? "no" : ""}
              onChange={(v) => save({ licensing_cost_ready: v === "yes" ? true : v === "no" ? false : null })}
            >
              <option value="">Not asked</option>
              <option value="yes">Yes</option>
              <option value="no">Not yet (interview locked)</option>
            </EditSelectField>}
            <EditDateTimeField label="Next follow-up" defaultValue={isoToLocalInput(a.next_follow_up_at)} onSave={(v) => save({ next_follow_up_at: localInputToIso(v) })} />
            {!a.licensed && <Field label="Licensing cost follow-up"><LicensingDatePicker value={a.licensing_follow_up_date} onChange={(value) => save({ licensing_follow_up_date: value })} /></Field>}
          </div>
          <p className="p-muted mt-3 text-[12px]">Changes save when you leave each field.</p>
        </Modal>
      )}
      {adminOpen === "assign" && (
        <Modal title="Recruiter, upline & priority" onClose={() => setAdminOpen(null)}>
          <div className="space-y-3">
            <EditSelectField label="Priority" value={priority ?? ""} onChange={(v) => save({ priority: v || "normal" })}>
              <option value="">Not set</option>
              {PRIORITIES.map((p) => <option key={p} value={p}>{PRIORITY_LABELS[p]}</option>)}
            </EditSelectField>
            <EditSelectField label="Recruiter" value={a.assigned_recruiter_id ?? ""} onChange={(v) => save({ assigned_recruiter_id: v || null })}>
              <option value="">— none —</option>
              {(usersQ.data?.users ?? []).map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
            </EditSelectField>
            {hierarchyQ.data?.canManage ? (
              <EditSelectField
                label="Upline"
                value={a.upline_override_id ?? ""}
                onChange={async (v) => {
                  try {
                    await changeUplineFn({ data: { id: applicantId, kind: "applicant", upline_id: v || null } });
                    invalidate();
                    qc.invalidateQueries({ queryKey: ["org"] });
                    qc.invalidateQueries({ queryKey: ["agentlink"] });
                    notify.success("Upline updated");
                  } catch (error) { notify.error("Could not change upline", error instanceof Error ? error.message : "Please try again."); }
                }}
              >
                <option value="">Automatic — {leadersQ.data?.users.find((u) => u.id === a.assigned_manager_id)?.name ?? "nearest leader"}</option>
                {hierarchyQ.data.leaders.map((leader) => <option key={leader.id} value={leader.id}>{leader.name}</option>)}
              </EditSelectField>
            ) : (
              <div><div className="p-label mb-1">Upline</div><span className="p-body">{uplineName ?? "— none —"}</span></div>
            )}
          </div>
        </Modal>
      )}
      {adminOpen === "interview" && (
        <Modal title="Interview status" description="Booking through the calendar updates this automatically; use these for a manual booking." onClose={() => setAdminOpen(null)}>
          <div className="flex flex-wrap gap-2">
            <OverviewToggle label="Scheduled" active={!!a.overview_scheduled_at} onToggle={(v) => onOverview("scheduled", v)} />
            <OverviewToggle label="Completed" active={!!a.overview_completed_at} onToggle={(v) => onOverview("completed", v)} />
          </div>
          {interviewCompleted && <div className="mt-4">{confirmationControls(true)}</div>}
        </Modal>
      )}
      {noShowOpen && (
        <Modal title="Mark No Show?" description="Use this only if the applicant did not attend. Their confirmation checkmarks will stay saved, and the existing follow-up emails will start." onClose={() => setNoShowOpen(false)}>
          {confirmationMutation.isError && <p role="alert" className="mb-3 text-[13px]">{confirmationMutation.error.message}</p>}
          <div className="flex flex-wrap gap-2">
            <Button variant="primary" loading={confirmationMutation.isPending} onClick={() => confirmationMutation.mutate({ data: { id: applicantId, action: "no_show", value: true } })}>Confirm No Show</Button>
            <Button disabled={confirmationMutation.isPending} onClick={() => setNoShowOpen(false)}>Cancel</Button>
          </div>
        </Modal>
      )}
      {adminOpen === "exam" && (
        <Modal title="State exam" onClose={() => setAdminOpen(null)} width={620}>
          <StateExamCard applicant={a} onDone={invalidate} />
        </Modal>
      )}
      {adminOpen === "followup" && (
        <Modal title="Pre-licensing follow-up" onClose={() => setAdminOpen(null)}>
          <FollowUpCard applicantId={applicantId} onSent={invalidate} />
        </Modal>
      )}
      {promoteOpen && (
        <PromoteModal applicant={a} onClose={() => setPromoteOpen(false)} onDone={invalidate} />
      )}
      {linkPromptOpen && (
        <AssignContractingLinkModal
          applicantId={applicantId}
          applicantName={[a?.first_name, a?.last_name].filter(Boolean).join(" ") || a?.email}
          onClose={() => setLinkPromptOpen(false)}
          onDone={invalidate}
        />
      )}
      {logOpen && (
        <LogActivityModal
          applicantId={applicantId}
          onClose={() => setLogOpen(false)}
          onLogged={() => {
            setLogOpen(false);
            invalidate();
          }}
        />
      )}
      {emailOpen && (
        <EmailComposerModal
          applicant={a}
          onClose={() => setEmailOpen(false)}
          onSent={() => {
            setEmailOpen(false);
            invalidate();
          }}
        />
      )}
    </Wrapper>
  );
}

/* -------------------------------------------------------------------------- */
/* Shells                                                                     */
/* -------------------------------------------------------------------------- */

function DrawerShell({
  children,
  title,
  headerRight,
  onClose,
}: {
  children: React.ReactNode;
  title: string;
  headerRight?: React.ReactNode;
  onClose?: () => void;
}) {
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose?.();
    }
    window.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[70] flex items-end sm:items-stretch sm:justify-end">
      <div className="fixed inset-0 bg-black/60 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div
        role="dialog"
        aria-modal="true"
        className="p-panel relative z-10 flex max-h-[92dvh] w-full flex-col rounded-b-none sm:h-full sm:max-h-none sm:max-w-[560px] sm:rounded-none sm:border-y-0 sm:border-r-0"
      >
        <header
          className="flex items-center justify-between gap-3 border-b px-4 py-3"
          style={{ borderColor: "var(--p-border)" }}
        >
          <h2 className="p-section-title min-w-0 truncate">{title}</h2>
          <div className="flex shrink-0 items-center gap-2">
            {headerRight}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="p-focus grid h-8 w-8 shrink-0 place-items-center rounded-md hover:bg-[var(--p-hover)]"
              style={{ color: "var(--p-text-2)" }}
            >
              <X size={15} aria-hidden />
            </button>
          </div>
        </header>
        <div className="min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  );
}

function PageShell({
  children,
  title,
  headerRight,
}: {
  children: React.ReactNode;
  title: string;
  headerRight?: React.ReactNode;
  onClose?: () => void;
}) {
  return (
    <div className="mx-auto max-w-[820px]">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link to="/portal/applicants">
            <Button variant="ghost" size="sm">
              <ChevronLeft size={15} aria-hidden /> Back
            </Button>
          </Link>
          <h1 className="p-title">{title}</h1>
        </div>
        <div className="flex items-center gap-2">{headerRight}</div>
      </div>
      {children}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Inline-edit fields                                                         */
/* -------------------------------------------------------------------------- */

function EditText({
  label,
  defaultValue,
  type = "text",
  onSave,
}: {
  label: string;
  defaultValue: string;
  type?: string;
  onSave: (v: string) => void;
}) {
  return (
    <Field label={label}>
      <Input
        type={type}
        defaultValue={defaultValue}
        onBlur={(e) => {
          const v = e.currentTarget.value.trim();
          if (v !== (defaultValue ?? "").trim()) onSave(v);
        }}
      />
    </Field>
  );
}

function EditSelectField({
  label,
  value,
  onChange,
  children,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  children: React.ReactNode;
}) {
  return (
    <Field label={label}>
      <Select value={value} onChange={(e) => onChange(e.target.value)}>
        {children}
      </Select>
    </Field>
  );
}

function EditDateTimeField({
  label,
  defaultValue,
  onSave,
}: {
  label: string;
  defaultValue: string;
  onSave: (v: string) => void;
}) {
  return (
    <Field label={label}>
      <Input
        type="datetime-local"
        defaultValue={defaultValue}
        onBlur={(e) => {
          if (e.currentTarget.value !== defaultValue) onSave(e.currentTarget.value);
        }}
      />
    </Field>
  );
}

function CopyButton({ value, label }: { value: string; label: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={async () => {
        try { await navigator.clipboard.writeText(value); setCopied(true); setTimeout(() => setCopied(false), 1500); }
        catch { notify.error("Couldn't copy", "Copy it manually instead."); }
      }}
    >
      {copied ? <Check size={14} aria-hidden /> : <Copy size={14} aria-hidden />} {copied ? "Copied" : label}
    </Button>
  );
}

function InfoSection({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="px-4 py-3.5">
      <div className="mb-2.5 flex items-center justify-between gap-3">
        <h3 className="text-[13px] font-semibold">{title}</h3>
        {action}
      </div>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[7.5rem_minmax(0,1fr)] gap-3 text-[13px]">
      <div className="p-muted">{label}</div>
      <div className="min-w-0 break-words">{value === null || value === undefined || value === "" ? <span className="p-muted">—</span> : value}</div>
    </div>
  );
}

function MoreMenu({ items }: { items: { label: string; onClick: () => void }[] }) {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); setOpen(false); } };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [open]);
  return (
    <div className="relative shrink-0">
      <Button variant="ghost" size="sm" aria-label="More actions" aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
        <MoreHorizontal size={16} aria-hidden />
      </Button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} aria-hidden />
          <div role="menu" className="p-panel absolute right-0 z-20 mt-1 w-60 py-1 shadow-lg">
            {items.map((it) => (
              <button
                key={it.label}
                type="button"
                role="menuitem"
                className="p-focus block w-full px-3 py-2 text-left text-[13px] hover:bg-[var(--p-hover)]"
                onClick={() => { setOpen(false); it.onClick(); }}
              >
                {it.label}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function QuickAction({ href, label, icon, onClick }: { href?: string; label: string; icon?: React.ReactNode; onClick?: () => void }) {
  if (!href) {
    return (
      <Button className="w-full" variant="secondary" size="sm" disabled title={`No phone number on file`}>
        {icon}
        {label}
      </Button>
    );
  }
  return (
    <a href={href} onClick={onClick} className="p-focus block rounded-[10px]">
      <Button className="w-full" variant="secondary" size="sm" tabIndex={-1}>
        {icon}
        {label}
      </Button>
    </a>
  );
}

/* -------------------------------------------------------------------------- */
/* Log Activity modal                                                         */
/* -------------------------------------------------------------------------- */

function LogActivityModal({
  applicantId,
  onClose,
  onLogged,
}: {
  applicantId: string;
  onClose: () => void;
  onLogged: () => void;
}) {
  const logFn = useServerFn(logApplicantActivity);
  const [type, setType] = useState("called");
  const [occurredAt, setOccurredAt] = useState(isoToLocalInput(new Date().toISOString()));
  const [notes, setNotes] = useState("");
  const [followUpAt, setFollowUpAt] = useState("");

  const isFollowUp = type === "follow_up_scheduled";

  const mut = useMutation({
    mutationFn: () =>
      logFn({
        data: {
          id: applicantId,
          type: type as any,
          notes: notes.trim() || undefined,
          occurred_at: localInputToIso(occurredAt) ?? undefined,
          follow_up_at: followUpAt ? localInputToIso(followUpAt) ?? undefined : undefined,
        },
      }),
    onSuccess: () => {
      notify.success("Activity logged");
      onLogged();
    },
    onError: () => notify.error("Couldn't log that activity", "Please try again in a moment."),
  });

  const canSubmit = !mut.isPending && (!isFollowUp || (!!followUpAt && !!notes.trim()));

  return (
    <Modal
      title="Log activity"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={() => mut.mutate()} loading={mut.isPending} disabled={!canSubmit}>
            Log activity
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Type">
          <Select value={type} onChange={(e) => setType(e.target.value)}>
            {ACTIVITY_TYPES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </Select>
        </Field>
        <Field label="Date & time">
          <Input type="datetime-local" value={occurredAt} onChange={(e) => setOccurredAt(e.target.value)} />
        </Field>
        {isFollowUp && (
          <Field label="Follow-up date & time" required>
            <Input type="datetime-local" value={followUpAt} onChange={(e) => setFollowUpAt(e.target.value)} />
          </Field>
        )}
        <Field label="Notes" required={isFollowUp}>
          <Textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Details…" />
        </Field>
      </div>
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/* Send Email composer                                                        */
/* -------------------------------------------------------------------------- */

function EmailComposerModal({
  applicant,
  onClose,
  onSent,
}: {
  applicant: any;
  onClose: () => void;
  onSent: () => void;
}) {
  const sendFn = useServerFn(sendBrandedApplicantEmail);
  const catalog = composerTemplates().map((t) => ({
    name: t.name,
    label: t.label,
    subject: t.subject,
    preview: [t.body.intro ?? "", ...(t.body.lines ?? [])].filter(Boolean).join("\n\n"),
  }));
  const values: Record<string, string> = {
    first_name: applicant.first_name ?? "",
    last_name: applicant.last_name ?? "",
    full_name: `${applicant.first_name ?? ""} ${applicant.last_name ?? ""}`.trim(),
  };

  const [mode, setMode] = useState<"template" | "custom">("template");
  const [templateName, setTemplateName] = useState(catalog[0]?.name ?? "");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");

  const active = catalog.find((t) => t.name === templateName);

  const mut = useMutation({
    mutationFn: () =>
      sendFn({
        data:
          mode === "template"
            ? { applicantId: applicant.id, template: templateName }
            : { applicantId: applicant.id, subject: subject.trim(), message: body.trim() },
      }),
    onSuccess: (res: any) => {
      if (res?.status === "skipped") {
        notify.error("Email not delivered", "This address is unsubscribed or bounced previously.");
      } else {
        notify.success("Email sent");
      }
      onSent();
    },
    onError: (err: any) =>
      notify.error(
        "Couldn't send that email",
        typeof err?.message === "string" && err.message
          ? err.message
          : "Please try again in a moment.",
      ),

  });

  const ready = mode === "template" ? !!templateName : !!subject.trim() && !!body.trim();

  return (
    <Modal
      title="Send email"
      description={applicant.email}
      width={640}
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            onClick={() => mut.mutate()}
            loading={mut.isPending}
            disabled={!ready}
          >
            Send email
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <SegmentedControl
          value={mode}
          onChange={setMode}
          options={[
            { value: "template", label: "Branded template" },
            { value: "custom", label: "Write your own" },
          ]}
        />
        {mode === "template" ? (
          <>
            <Field label="Template" hint="Sent in the Vantage template, personalized automatically.">
              <Select value={templateName} onChange={(e) => setTemplateName(e.target.value)}>
                {catalog.map((t) => (
                  <option key={t.name} value={t.name}>{t.label}</option>
                ))}
              </Select>
            </Field>
            {active ? (
              <div
                className="rounded-[10px] border p-3"
                style={{ borderColor: "var(--p-border)", background: "var(--p-raised)" }}
              >
                <div className="p-label mb-1.5">Preview</div>
                <div className="p-secondary mb-1 font-semibold">
                  {fillTemplate(active.subject, values)}
                </div>
                <div className="p-body whitespace-pre-wrap">
                  {fillTemplate(active.preview, values)}
                </div>
              </div>
            ) : null}
          </>
        ) : (
          <>
            <Field label="Subject">
              <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Subject" />
            </Field>
            <Field label="Message" hint="Sent inside the Vantage branded layout.">
              <Textarea rows={8} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Write your message…" />
            </Field>
            {body.trim() && (
              <div className="rounded-[10px] border p-3" style={{ borderColor: "var(--p-border)", background: "var(--p-raised)" }}>
                <div className="p-label mb-1.5">Preview</div>
                <div className="p-secondary mb-1 font-semibold">{subject || "(no subject)"}</div>
                <div className="p-body whitespace-pre-wrap">{body}</div>
              </div>
            )}
          </>
        )}
      </div>
    </Modal>
  );
}

/* -------------------------------------------------------------------------- */
/* Ported sub-components (promote / overview / discord / follow-up / eval)     */
/* -------------------------------------------------------------------------- */

function PromoteModal({ applicant, onClose, onDone }: { applicant: any; onClose: () => void; onDone: () => void }) {
  const ctxFn = useServerFn(getInvitableContext);
  const promoteFn = useServerFn(promoteApplicantToAgent);
  const ctxQ = useQuery({ queryKey: ["invite", "context"], queryFn: () => ctxFn() });

  const [role, setRole] = useState<"agent" | "leader">("agent");
  const [parent, setParent] = useState("");
  const [team, setTeam] = useState("");
  const [email, setEmail] = useState(applicant.email ?? "");
  const [phone, setPhone] = useState(applicant.phone ?? "");
  const [licensed, setLicensed] = useState(!!applicant.licensed);
  const [link, setLink] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const mut = useMutation({
    mutationFn: () =>
      promoteFn({
        data: {
          applicant_id: applicant.id,
          role,
          parent_user_id: parent || "",
          team_id: team || "",
          email: email.trim(),
          phone: phone.trim(),
          state: applicant.resident_state ?? applicant.state ?? "",
          licensed,
        },
      }),
    onSuccess: (res: { token: string }) => {
      const origin = typeof window !== "undefined" ? window.location.origin : "";
      setLink(`${origin}/portal-invite/${res.token}`);
      setError("");
      onDone();
    },
    onError: (e: unknown) => setError((e as Error).message || "Could not promote applicant."),
  });

  const parents = ctxQ.data?.parents ?? [];
  const teams = ctxQ.data?.teams ?? [];
  const canPromote = (ctxQ.data?.allowedRoles ?? []).includes("agent");

  return (
    <Modal
      title="Promote to Agent"
      description="Creates a secure portal invitation and moves them to Active. The account is created when they accept."
      onClose={onClose}
    >
      {!canPromote ? (
        <div className="p-body">Your account isn't permitted to invite agents.</div>
      ) : link ? (
        <div>
          <div className="p-secondary mb-2">Invitation created. Share this link:</div>
          <div className="flex gap-2">
            <Input readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
            <Button
              variant="primary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(link);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                } catch {
                  /* noop */
                }
              }}
            >
              {copied ? "Copied!" : "Copy"}
            </Button>
          </div>
          <Button variant="ghost" className="mt-4 w-full" onClick={onClose}>Done</Button>
        </div>
      ) : (
        <div className="grid gap-4">
          <Field label="Role">
            <Select value={role} onChange={(e) => setRole(e.target.value as any)}>
              <option value="agent">Agent</option>
              {(ctxQ.data?.allowedRoles ?? []).includes("leader") && <option value="leader">Leader</option>}
            </Select>
          </Field>
          <Field label="Reports to">
            <Select value={parent} onChange={(e) => setParent(e.target.value)}>
              <option value="">— none —</option>
              {parents.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </Select>
          </Field>
          <Field label="Team">
            <Select value={team} onChange={(e) => setTeam(e.target.value)}>
              <option value="">— none —</option>
              {teams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </Select>
          </Field>
          <Field label="Email"><Input value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
          <Field label="Phone"><Input value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
          <Checkbox checked={licensed} onChange={setLicensed} label="Currently licensed" />
          {error && (
            <div className="rounded-[10px] border p-3 text-[13px]" style={{ borderColor: "var(--p-red)", background: "rgba(220,106,98,0.1)", color: "var(--p-red)" }}>
              {error}
            </div>
          )}
          <div className="mt-1 flex gap-3">
            <Button variant="ghost" className="flex-1" onClick={onClose}>Cancel</Button>
            <Button
              variant="primary"
              className="flex-1"
              onClick={() => mut.mutate()}
              loading={mut.isPending}
              disabled={!email.trim()}
            >
              Confirm & create invitation
            </Button>
          </div>
        </div>
      )}
    </Modal>
  );
}

function CourseEnrollmentCard({ applicantId, confirmedAt, onChange }: { applicantId: string; confirmedAt: string | null; onChange: () => void }) {
  const setFlag = useServerFn(setCourseConfirmed);
  const [busy, setBusy] = useState(false);
  const confirmed = !!confirmedAt;
  async function toggle() {
    setBusy(true);
    try {
      await setFlag({ data: { id: applicantId, value: !confirmed } });
      onChange();
    } catch (e) {
      notify.error("Couldn't update course status", (e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel title="Course enrollment" description="Confirm once they've purchased their pre-licensing course.">
      <div className="mb-3 flex items-center gap-2">
        <Badge tone={confirmed ? "green" : "amber"}>{confirmed ? "Purchase confirmed" : "Pending purchase"}</Badge>
        {confirmedAt && <span className="p-secondary">{new Date(confirmedAt).toLocaleDateString()}</span>}
      </div>
      <Button variant={confirmed ? "secondary" : "primary"} onClick={toggle} loading={busy}>
        {confirmed && <Check size={14} aria-hidden />}
        {confirmed ? "Undo course confirmation" : "Mark course purchase confirmed"}
      </Button>
    </Panel>
  );
}

function DiscordCard({ applicantId, confirmed, onChange }: { applicantId: string; confirmed: boolean; onChange: () => void }) {
  const setFlag = useServerFn(setDiscordConfirmed);
  const [busy, setBusy] = useState(false);
  async function toggle() {
    setBusy(true);
    try {
      await setFlag({ data: { id: applicantId, value: !confirmed } });
      onChange();
    } finally {
      setBusy(false);
    }
  }
  return (
    <Panel title="Discord confirmation" description={`Confirm once you've seen their course-post screenshot in #unlicensed.`}>
      <Button variant={confirmed ? "secondary" : "outline"} onClick={toggle} loading={busy}>
        {confirmed && <Check size={14} aria-hidden />}
        {confirmed ? "Course post confirmed" : "Mark course post confirmed"}
      </Button>
    </Panel>
  );
}

function FollowUpCard({ applicantId, onSent }: { applicantId: string; onSent: () => void }) {
  const send = useServerFn(sendFollowUpEmail);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  async function onSend() {
    setSending(true);
    setError("");
    try {
      await send({ data: { id: applicantId } });
      setSent(true);
      setTimeout(() => setSent(false), 2500);
      onSent();
    } catch (e) {
      setError((e as Error).message || "Could not send follow-up.");
    } finally {
      setSending(false);
    }
  }
  return (
    <Panel title="Pre-licensing follow-up" description="Sends the weekly check-in template and logs it on the timeline.">
      <Button variant="outline" onClick={onSend} loading={sending}>
        {sent && <Check size={14} aria-hidden />}
        {sent ? "Follow-up sent" : "Send follow-up email"}
      </Button>
      {error && (
        <p className="mt-2 text-[12.5px]" style={{ color: "var(--p-red)" }}>
          We couldn't send that follow-up. Please try again in a moment.
        </p>
      )}
    </Panel>
  );
}

const EVAL_LABELS: Record<string, string> = {
  full_name: "Full name",
  phone: "Phone",
  desired_monthly_income: "Desired monthly income",
  employment_status: "Employment status",
  time_commitment: "Time commitment",
  hours_per_week: "Hours per week",
  why_join: "Why join Vantage",
  why_you: "Why we should choose them",
  looking_for: "Looking for",
  path_interest: "Path interest",
  motivation: "Motivation",
  goal_12mo: "12-month goal",
  commission_comfort: "Commission comfort",
  willing_to_call: "Willing to call daily",
  coachable: "Coachable",
  start_timeframe: "Can start",
  comments: "Comments",
  licensing_status: "Licensing status",
  why: "Why join Vantage",
};
function evalFieldLabel(k: string): string {
  return EVAL_LABELS[k] ?? k.replace(/_/g, " ");
}

/* -------------------------------------------------------------------------- */
/* State exam scheduling + result                                             */
/* -------------------------------------------------------------------------- */

function StateExamCard({ applicant, onDone }: { applicant: any; onDone: () => void }) {
  const schedule = useServerFn(setApplicantExam);
  const mark = useServerFn(markExamResult);
  const followUp = useServerFn(startApplicantFollowUp);
  const [date, setDate] = useState(isoToLocalInput(applicant.exam_date));
  const [provider, setProvider] = useState(applicant.exam_provider ?? "");
  const [examFormat, setExamFormat] = useState(applicant.exam_format ?? "");
  const saveDetails = useServerFn(updateApplicant);
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<unknown>, message: string) {
    setBusy(true);
    try {
      await fn();
      notify.success(message);
      onDone();
    } catch (e) {
      notify.error(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      title="State exam"
      description="Scheduling the exam moves them to State Exam and starts their reminder sequence."
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Exam date & time">
          <Input type="datetime-local" value={date} onChange={(e) => setDate(e.target.value)} />
        </Field>
        <Field label="Exam format">
          <Select value={examFormat} onChange={(e) => setExamFormat(e.target.value)}>
            <option value="">Not specified</option><option value="online">Online</option><option value="in_person">In person</option>
          </Select>
        </Field>
        <Field label="Exam testing provider">
          <Input
            value={provider}
            placeholder="Pearson VUE, Prometric…"
            onChange={(e) => setProvider(e.target.value)}
          />
        </Field>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => run(
          () => saveDetails({ data: { id: applicant.id, exam_format: examFormat || null, exam_provider: provider || null } }),
          "Exam details saved",
        )}>Save exam details</Button>
        <Button
          size="sm"
          disabled={busy || !date}
          onClick={() =>
            run(
              () =>
                schedule({
                  data: {
                    id: applicant.id,
                    exam_date: localInputToIso(date) ?? date,
                    exam_provider: provider,
                    exam_format: examFormat || null,
                  },
                }),
              "Exam scheduled — reminders are on",
            )
          }
        >
          {applicant.exam_date ? "Update exam" : "Schedule exam"}
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={busy}
          onClick={() =>
            run(
              () => mark({ data: { id: applicant.id, result: "passed" } }),
              "Marked passed — moved to Licensing",
            )
          }
        >
          <Check size={14} aria-hidden /> Passed
        </Button>
        <Button
          variant="secondary"
          size="sm"
          disabled={busy}
          onClick={() =>
            run(() => mark({ data: { id: applicant.id, result: "failed" } }), "Marked not passed")
          }
        >
          Not passed
        </Button>
        <Button
          variant="ghost"
          size="sm"
          disabled={busy}
          onClick={() =>
            run(() => followUp({ data: { id: applicant.id } }), "Follow up sequence started")
          }
        >
          Start follow up
        </Button>
      </div>
      {applicant.exam_result && (
        <div className="mt-3">
          <Badge tone={applicant.exam_result === "passed" ? "green" : applicant.exam_result === "failed" ? "red" : "amber"}>
            {applicant.exam_result === "passed" ? "Passed" : applicant.exam_result === "failed" ? "Not passed" : "Pending"}
          </Badge>
        </div>
      )}
      <div className="mt-3">
        <Field label="Exam result">
          <Select value={applicant.exam_result ?? "pending"} disabled={busy} onChange={(e) => {
            const result = e.target.value;
            if (result === "passed" || result === "failed") run(() => mark({ data: { id: applicant.id, result } }), "Exam result saved");
            else run(() => saveDetails({ data: { id: applicant.id, exam_result: "pending" } }), "Result reset to pending");
          }}>
            <option value="pending">Pending</option><option value="passed">Passed</option><option value="failed">Failed</option>
          </Select>
        </Field>
      </div>
    </Panel>
  );
}

function OnboardingProgressCard({ steps, applicantId }: { steps: unknown; applicantId: string }) {
  const qc = useQueryClient();
  const fetchContent = useServerFn(getOnboardingContent);
  const setStep = useServerFn(setAgentOnboardingStep);
  const contentQ = useQuery({ queryKey: ["onboarding", "content"], queryFn: () => fetchContent() });
  const s = (steps ?? {}) as Record<string, { completed?: boolean }>;
  const defs = contentQ.data?.steps ?? [];
  const list = defs.length
    ? defs.map((d: OnboardingStepRow) => ({ key: d.step_key, label: d.title, required: d.is_required }))
    : ONBOARDING_STEP_ORDER.map((k) => ({ key: k, label: ONBOARDING_STEP_LABELS[k], required: true }));
  const required = list.filter((x: { required: boolean }) => x.required);
  const total = required.length || list.length;
  const done = (required.length ? required : list).filter((x: { key: string }) => s[x.key]?.completed === true).length;

  const mut = useMutation({
    mutationFn: (v: { step: string; completed: boolean }) =>
      setStep({ data: { applicant_id: applicantId, step: v.step, completed: v.completed } }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["applicant"] });
      qc.invalidateQueries({ queryKey: ["applicants"] });
    },
  });

  return (
    <Panel
      title="Onboarding progress"
      actions={<Badge tone={done === total ? "green" : "gold"}>{done}/{total}</Badge>}
    >
      <div className="mb-3 h-1.5 overflow-hidden rounded-full" style={{ background: "var(--p-hover)" }}>
        <div
          className="h-full rounded-full transition-all"
          style={{
            width: `${Math.max(4, Math.round((done / Math.max(1, total)) * 100))}%`,
            background: "var(--p-gold)",
          }}
        />
      </div>
      <div className="flex flex-col gap-2">
        {list.map((item: { key: string; label: string; required: boolean }) => {
          const stepDone = s[item.key]?.completed === true;
          return (
            <button
              key={item.key}
              type="button"
              disabled={mut.isPending}
              onClick={() => mut.mutate({ step: item.key, completed: !stepDone })}
              className="flex items-center gap-2.5 rounded-[8px] px-1 py-1 text-left text-[13px] transition-colors hover:bg-[var(--p-hover)] disabled:opacity-60"
            >
              <span
                className="flex h-4 w-4 flex-none items-center justify-center rounded-full border"
                style={
                  stepDone
                    ? { borderColor: "var(--p-green)", background: "var(--p-green)", color: "var(--p-bg)" }
                    : { borderColor: "var(--p-border-strong)", color: "transparent" }
                }
                aria-hidden
              >
                <Check size={10} strokeWidth={3} />
              </span>
              <span className={stepDone ? "p-body" : "p-secondary"}>{item.label}</span>
              {!item.required && <Badge tone="neutral">Optional</Badge>}
            </button>
          );
        })}
      </div>
      <p className="p-muted mt-2 text-[12px]">Tap a step to confirm or undo it for this agent.</p>
    </Panel>
  );
}


function OverviewToggle({ label, active, onToggle }: { label: string; active: boolean; onToggle: (v: boolean) => void }) {
  return (
    <Button
      variant={active ? "secondary" : "outline"}
      size="sm"
      aria-pressed={active}
      onClick={() => onToggle(!active)}
    >
      <span
        className="flex h-4 w-4 items-center justify-center rounded-full border"
        style={
          active
            ? { borderColor: "var(--p-green)", background: "var(--p-green)", color: "var(--p-bg)" }
            : { borderColor: "var(--p-border-strong)", color: "transparent" }
        }
        aria-hidden
      >
        <Check size={10} strokeWidth={3} />
      </span>
      {label}
    </Button>
  );
}


/* -------------------------------------------------------------------------- */
/* Email history                                                              */
/* -------------------------------------------------------------------------- */

function ApplicantEmailHistory({ applicantId }: { applicantId: string }) {
  const listFn = useServerFn(listEmailHistory);
  const q = useQuery({
    queryKey: ["applicant", applicantId, "emails"],
    queryFn: () => listFn({ data: { applicantId, limit: 50 } }),
  });

  if (q.isLoading) return <ListSkeleton rows={5} />;
  if (q.isError) {
    return <EmptyState title="Couldn't load email history" description="Please try again." />;
  }
  const rows = (q.data ?? []) as any[];
  if (!rows.length) {
    return (
      <EmptyState
        title="No emails yet"
        description="Automated and manual emails to this applicant will appear here."
      />
    );
  }

  return (
    <Panel title="Emails" description="Everything sent to this applicant.">
      <div className="flex flex-col divide-y" style={{ borderColor: "var(--p-border)" }}>
        {rows.map((r) => (
          <div key={r.id} className="flex flex-wrap items-center gap-2 py-2.5">
            <div className="min-w-0 flex-1">
              <div className="p-secondary truncate font-medium">{r.subject || r.template_name}</div>
              <div className="p-muted">
                {new Date(r.created_at).toLocaleString()} · {r.template_name || r.template_key}
                {r.automated === false ? " · manual" : ""}
              </div>
            </div>
            <Badge
              tone={
                r.status === "sent" || r.status === "delivered"
                  ? "green"
                  : r.status === "failed" || r.status === "bounced"
                    ? "red"
                    : "amber"
              }
            >
              {r.status}
            </Badge>
          </div>
        ))}
      </div>
    </Panel>
  );
}
