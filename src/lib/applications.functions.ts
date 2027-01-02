import { cleanAgencyDetails, agencyDetailLines } from "@/lib/agency-questions";
import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";
import { communicationConsentSchema } from "@/lib/application-consent";
import type { Database } from "@/integrations/supabase/types";
import { queueEmail, sendAgentNewApplicant } from "@/lib/emails/send";
import { scheduleLabel } from "@/lib/recruit-alert";
import { mayBookInterview } from "@/lib/interview-eligibility";
import { licensingFollowUpDate, licensingFollowUpDateSchema } from "@/lib/licensing-follow-up";
import { applicantAge, applicantExternalDestination, shouldSendIndependentAgentEmail } from "@/lib/applicant-birth-date";

function serverClient() {
  const url = process.env.SUPABASE_URL!;
  const key = process.env.SUPABASE_PUBLISHABLE_KEY!;
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, storage: undefined },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`) {
          headers.delete("Authorization");
        }
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

const applicationSchema = z
  .object({
    first_name: z.string().trim().min(1).max(80),
    last_name: z.string().trim().min(1).max(80),
    email: z.string().trim().email().max(200),
    phone: z.string().trim().min(7).max(40),
    state: z.string().trim().length(2),
    date_of_birth: z.string().refine((value) => applicantAge(value) !== null, "Enter a valid date of birth").optional(),
    licensed: z.boolean(),
    work_authorized: z.boolean().optional(),
    licensing_cost_ready: z.boolean().optional(),
    licensing_follow_up_date: licensingFollowUpDateSchema.optional(),
    has_downlines: z.boolean().optional(),
    instagram_handle: z.string().trim().max(80).optional().or(z.literal("")),
    why_text: z.string().trim().min(10).max(2000),
    consent_contact: communicationConsentSchema,
    // Attribution — either an existing recruiter uuid OR a typed name.
    referred_by_profile_id: z.string().uuid().optional().or(z.literal("")),
    referred_by_name: z.string().trim().max(160).optional().or(z.literal("")),
    original_referral_profile_id: z.string().uuid().optional().or(z.literal("")),
    referral_slug: z.string().trim().max(120).optional().or(z.literal("")),
    referral_source: z.enum(["referral_link", "manual", "direct", "self"]).optional(),
    referral_landing_url: z.string().trim().max(600).optional().or(z.literal("")),
    invalid_referral_slug: z.string().trim().max(120).optional().or(z.literal("")),
    // Monday overview slot the applicant picked on the form (ISO-8601 UTC).
    requested_overview_at: z.string().trim().max(40).optional().or(z.literal("")),
    interview_calendar_id: z.string().uuid().nullable().optional(),
    // Agency Owners & Builders track (from /agency/apply).
    agency: z.union([
      z.object({
        track: z.literal("builder"),
        team_size: z.number().int().min(1).max(100000),
        monthly_production: z.string().trim().min(1).max(60),
        agency_name: z.literal("").optional(),
        builder_priorities: z.array(z.enum(["leads", "systems", "training", "leadership", "compensation", "other"])).min(1).max(6),
        builder_priority_other: z.string().trim().max(300).optional().or(z.literal("")),
        bottleneck: z.literal("").optional(),
        help_needed: z.literal("").optional(),
        details: z.record(z.string(), z.union([z.string().max(200), z.array(z.string().max(60)).max(10)])).default({}),
      }).refine((value) => !value.builder_priorities.includes("other") || !!value.builder_priority_other, {
        message: "Describe what else you are looking for", path: ["builder_priority_other"],
      }),
      z.object({
        track: z.literal("owner"),
        team_size: z.number().int().min(1).max(100000),
        monthly_production: z.string().trim().min(1).max(60),
        agency_name: z.string().trim().min(1).max(160),
        builder_priorities: z.array(z.never()).max(0).optional(),
        builder_priority_other: z.literal("").optional(),
        bottleneck: z.string().trim().min(1).max(1000),
        help_needed: z.string().trim().min(1).max(1000),
        details: z.record(z.string(), z.union([z.string().max(200), z.array(z.string().max(60)).max(10)])).default({}),
      }),
    ]).optional(),

  })
  .refine(
    (d) =>
      d.referral_source === "self" ||
      (typeof d.referred_by_profile_id === "string" && d.referred_by_profile_id.length > 0) ||
      (typeof d.referred_by_name === "string" && d.referred_by_name.length > 0),
    { message: "Provide a recruiter", path: ["referred_by_profile_id"] },
  );

const independentApplicationSchema = z.object({
  first_name: z.string().trim().min(1).max(80),
  last_name: z.string().trim().min(1).max(80),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().min(7).max(40),
  state: z.string().trim().length(2),
  date_of_birth: z.string().refine((value) => applicantAge(value) !== null, "Enter a valid date of birth"),
  licensed: z.literal(true),
  consent_contact: communicationConsentSchema,
  referred_by_profile_id: z.string().uuid().optional().or(z.literal("")),
  referred_by_name: z.string().trim().max(160).optional().or(z.literal("")),
  original_referral_profile_id: z.string().uuid().optional().or(z.literal("")),
  referral_slug: z.string().trim().max(120).optional().or(z.literal("")),
  referral_landing_url: z.string().trim().max(600).optional().or(z.literal("")),
  invalid_referral_slug: z.string().trim().max(120).optional().or(z.literal("")),
});

function formatBirthDate(value: string): string {
  const [y, m, d] = value.split("-").map(Number);
  const age = applicantAge(value);
  const label = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", { timeZone: "UTC", month: "long", day: "numeric", year: "numeric" });
  return age === null ? label : `${label} (age ${age})`;
}

/** The 36+ licensed path saves the applicant in the portal as an Independent Agent
 * (no interview booking), alerts the recruiter/house recruiter and Discord, and
 * delivers the fixed independent-agent welcome before the public welcome page. */
export const submitIndependentApplication = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => independentApplicationSchema.parse(data))
  .handler(async ({ data }) => {
    const redirectUrl = applicantExternalDestination(data.date_of_birth, data.licensed);
    if (!redirectUrl || !shouldSendIndependentAgentEmail(data.date_of_birth, data.licensed)) {
      throw new Error("The independent welcome is for licensed applicants aged 36 and older.");
    }
    const supabase = serverClient();
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const hasRecruiter = !!data.referred_by_profile_id || !!data.referred_by_name;
    const referral_source = !hasRecruiter ? "self"
      : data.original_referral_profile_id && data.original_referral_profile_id === data.referred_by_profile_id ? "referral_link" : "manual";
    const { data: result, error } = await supabase.rpc("submit_application", {
      payload: {
        ...data,
        why_text: "Independent agent (licensed, 36+)",
        consent_contact: data.consent_contact,
        referral_source,
      } as never,
    });
    if (error) throw new Error(error.message);
    const res = result as { id: string; token: string };
    const { error: saveError } = await supabaseAdmin.from("applicants")
      .update({ date_of_birth: data.date_of_birth, recruiting_status: "independent" } as never)
      .eq("id", res.id).eq("confirmation_token", res.token);
    if (saveError) console.error("Saving independent applicant failed", saveError.message);
    try {
      await (supabaseAdmin as any).from("applicant_activities").insert({
        applicant_id: res.id,
        event_type: "independent_hired",
        summary: "Applied as a licensed independent agent (36+) — sent the InsuraCloud welcome",
        data: { source: "application" },
      });
    } catch (e) { console.error("independent activity log failed", e); }

    const email = data.email.trim().toLowerCase();
    const toName = `${data.first_name} ${data.last_name}`.trim();
    const { sendEmail } = await import("@/lib/email/dispatch.server");
    await sendEmail({
      template: "independent-agent-hired",
      to: email,
      toName,
      sendKey: res.id,
      context: { first_name: data.first_name, full_name: toName, email },
    });

    // Recruiter (or house recruiter) alert with date of birth.
    let ctx: { recruiter_name?: string | null; recruiter_email?: string | null; referred_by_name?: string | null } = {};
    try {
      const { data: raw } = await (supabase as any).rpc("get_applicant_notify_context", { _token: res.token });
      if (raw && typeof raw === "object") ctx = raw;
    } catch (e) { console.error("get_applicant_notify_context failed", e); }
    let alertEmail = ctx.recruiter_email ?? null;
    let alertName = ctx.recruiter_name ?? null;
    if (!alertEmail) {
      try {
        const { data: setting } = await (supabaseAdmin as any).from("system_settings").select("value").eq("key", "house_recruiter_profile_id").maybeSingle();
        const houseId = setting?.value?.trim();
        if (houseId) {
          const { data: house } = await (supabaseAdmin as any).from("profiles").select("email, full_name").eq("id", houseId).maybeSingle();
          if (house?.email) { alertEmail = house.email; alertName = house.full_name ?? null; }
        }
      } catch (e) { console.error("house recruiter lookup failed", e); }
    }
    const recruiterName = !hasRecruiter ? "Found us directly" : ctx.recruiter_name?.trim() || ctx.referred_by_name?.trim() || data.referred_by_name || null;
    const birthLabel = formatBirthDate(data.date_of_birth);
    if (alertEmail) {
      await sendAgentNewApplicant(supabase as never, {
        agentEmail: alertEmail,
        agentName: alertName,
        applicantId: res.id,
        applicantName: toName,
        applicantEmail: data.email,
        applicantPhone: data.phone,
        state: data.state,
        licensed: true,
        independent: true,
        dateOfBirth: birthLabel,
        scheduleLabel: "No interview — sent to the independent (InsuraCloud) welcome",
        referredByName: recruiterName ?? undefined,
        applicantUrl: `${(process.env.VANTAGE_APP_URL || "https://vantage-financial.net").replace(/\/$/, "")}/portal/crm/${res.id}`,
      });
    }
    const { notifyNewRecruit } = await import("@/lib/discord.server");
    const discord = await notifyNewRecruit({
      firstName: data.first_name,
      lastName: data.last_name,
      recruiterName,
      licensed: true,
      independent: true,
      state: data.state,
      scheduleOverride: "No interview — independent agent",
    });
    try {
      await (supabaseAdmin as any).from("applicant_activities").insert({
        applicant_id: res.id,
        event_type: "discord_alert",
        summary: discord.ok ? "Discord recruiting alert posted" : discord.reason === "no_webhook" ? "Discord alert skipped — no webhook configured" : "Discord alert rejected by Discord",
        data: { ok: discord.ok, reason: discord.reason ?? null },
      });
    } catch (e) { console.error("discord activity log failed", e); }
    return { redirect_url: redirectUrl };
  });

export const submitApplication = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => applicationSchema.parse(data))
  .handler(async ({ data }) => {
    // The external path never resolves calendars, creates bookings, or sends Vantage recruiting emails.
    const externalDestination = !data.agency && data.date_of_birth ? applicantExternalDestination(data.date_of_birth, data.licensed) : null;
    if (externalDestination) {
      return { redirect_url: externalDestination, token: "", booked_at: null, success_page_type: data.licensed ? "licensed" as const : "unlicensed" as const };
    }
    if (!data.agency && !data.date_of_birth) throw new Error("Enter your date of birth");
    const supabase = serverClient();
    const { agency: rawAgency, interview_calendar_id: shownCalendar, licensing_cost_ready: costAnswer, licensing_follow_up_date: followUpDate, ...payload } = data;
    // Enforced here too, so a stale or hand-built request cannot book past the question.
    const mayBook = !!rawAgency || mayBookInterview(data.licensed, costAnswer);
    if (!mayBook && data.requested_overview_at) throw new Error("Please refresh the page and answer whether you can cover your licensing cost before booking an interview");
    const licensingCostReady = rawAgency || data.licensed ? null : costAnswer ?? null;
    const { calendarForApplicant } = await import("@/lib/interview/calendar.server");
    const { matchesCalendar } = await import("@/lib/interview/rules");
    const calendar = await calendarForApplicant(data.referred_by_profile_id || null, rawAgency ? null : data.licensed);
    if (data.requested_overview_at && data.requested_overview_at !== "none") {
      if (!matchesCalendar(shownCalendar ?? null, calendar.id)) throw new Error("Your recruiting team's calendar changed. Refresh and choose a new time.");
      const { fetchCalSlots } = await import("@/lib/calcom.server");
      const slots = await fetchCalSlots(calendar);
      if (!slots.some((s) => s.startIso === new Date(data.requested_overview_at as string).toISOString())) throw new Error("That time is no longer available. Please choose another time.");
    }
    const agency = rawAgency ? { ...rawAgency, details: cleanAgencyDetails(rawAgency.track, rawAgency.details) } : undefined;
    const extraLines = agency ? agencyDetailLines(agency.track, agency.details) : [];
    const { data: result, error } = await supabase.rpc("submit_application", {
      payload: payload as never,
    });
    if (error) throw new Error(error.message);
    const res = result as {
      id: string;
      token: string;
      success_page_type: "licensed" | "unlicensed";
      recruiter_id: string | null;
    };
    if (data.work_authorized !== undefined) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin.from("applicants")
        .update({ work_authorized: data.work_authorized } as never).eq("id", res.id).eq("confirmation_token", res.token);
    }
    if (licensingCostReady !== null) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error: costError } = await supabaseAdmin.from("applicants")
        .update({ licensing_cost_ready: licensingCostReady, licensing_follow_up_date: licensingFollowUpDate(data.licensed, licensingCostReady, followUpDate) }).eq("id", res.id).eq("confirmation_token", res.token);
      if (costError) throw new Error("Your application was received, but your licensing answer and follow-up date could not be saved. Please contact your recruiter.");
    }
    if (data.date_of_birth) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error: birthDateError } = await supabaseAdmin.from("applicants")
        .update({ date_of_birth: data.date_of_birth }).eq("id", res.id).eq("confirmation_token", res.token);
      if (birthDateError) throw new Error("Your application was received, but your date of birth could not be saved. Please contact your recruiter.");
    }
    // Pin the resolved calendar before booking so later hierarchy changes cannot move the interview.
    if (calendar.id) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error: calendarError } = await supabaseAdmin.from("applicants").update({ interview_calendar_id: calendar.id }).eq("id", res.id).eq("confirmation_token", res.token);
      if (calendarError) throw new Error("Your application was received, but the interview calendar could not be saved. Contact your recruiter before booking.");
    }
    const AGENCY_LABEL = { builder: "Builder", owner: "Owner" } as const;
    if (agency) {
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { error: aErr } = await supabaseAdmin.from("applicants").update({
          applicant_type: "agency",
          agency_track: agency.track,
          team_size: agency.team_size,
          monthly_production: agency.monthly_production,
          agency_name: agency.agency_name || null,
          builder_priorities: agency.track === "builder" ? agency.builder_priorities : [],
          builder_priority_other: agency.builder_priority_other || null,
          agency_bottleneck: agency.bottleneck || null,
          agency_help_needed: agency.help_needed || null,
          current_imo: typeof agency.details.current_imo === "string" ? agency.details.current_imo : null,
          agency_details: agency.details,
        } as never).eq("id", res.id);
        if (aErr) console.error("Saving agency fields failed", aErr.message);
      } catch (e) { console.error("Saving agency fields failed", e); }
    }

    // Persist the overview slot they picked on the form so the pipeline shows an
    // intended date even before Calendly confirms it. "none" means they couldn't
    // attend any date and want a 1:1 call instead. Never blocks submission.
    if (data.requested_overview_at) {
      const { error: slotError } = await (supabase as any).rpc("set_requested_overview", {
        _token: res.token,
        _at: data.requested_overview_at === "none" ? null : data.requested_overview_at,
      });
      if (slotError) console.error("set_requested_overview failed", slotError.message);
    }

    // Book the chosen 1:1 time directly on Cal.com — no extra confirm step.
    let booked_at: string | null = null;
    let booking_error: string | null = null;
    if (data.requested_overview_at && data.requested_overview_at !== "none") {
      const { createCalBooking } = await import("@/lib/calcom.server");
      const b = await createCalBooking({
        startIso: data.requested_overview_at,
        name: `${data.first_name} ${data.last_name}`.trim(),
        email: data.email,
        phone: data.phone,
        licensed: data.licensed,
        instagram: data.instagram_handle || null,
        notes: [
          agency?.track === "builder" ? `AGENCY STRATEGY CALL — Builder · ${agency.team_size} downlines · ${agency.monthly_production} · priorities: ${agency.builder_priorities.join(", ")}${agency.builder_priority_other ? ` (${agency.builder_priority_other})` : ""}` : null,
          agency?.track === "owner" ? `AGENCY STRATEGY CALL — Owner · ${agency.agency_name} · ${agency.team_size} active writers · bottleneck: ${agency.bottleneck} · ${agency.monthly_production} monthly · needs: ${agency.help_needed}` : null,
          extraLines.length ? extraLines.join(" · ") : null,
          data.referred_by_name ? `Referred by ${data.referred_by_name}` : null,
          data.licensed ? "Licensed" : "Not licensed",
          data.state ? `State: ${data.state}` : null,
        ]
          .filter(Boolean)
          .join(" · "),
      }, calendar);
      if (b.ok) {
        booked_at = data.requested_overview_at;
        const { error: mErr } = await (supabase as any).rpc("mark_scheduled_by_token", { _token: res.token });
        if (mErr) console.error("mark_scheduled_by_token failed", mErr.message);
        {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          // A booking that exists in the calendar but not on the record gets no reminders: make the gap visible.
          const flagUnsaved = async (reason: string) => {
            console.error("Saving Cal.com booking failed", reason);
            await supabaseAdmin.from("applicant_activities").insert({ applicant_id: res.id, event_type: "booking_save_failed", summary: "Interview was booked in the calendar but could not be saved to this record — reminders did not start", data: { booking_id: b.uid, start: booked_at } });
          };
          try {
            const { error: saveError } = await supabaseAdmin.from("applicants").update({
              scheduled_event_id: b.uid,
              scheduled_event_seat_id: b.seatUid,
              scheduled_event_start: booked_at,
              scheduled_event_url: b.rescheduleUrl || `https://cal.com/reschedule/${encodeURIComponent(b.uid)}`,
            }).eq("id", res.id);
            if (saveError) await flagUnsaved(saveError.message);
            else {
              const { startSequence } = await import("@/lib/recruiting/stage-engine.server");
              await startSequence(res.id, "interview_reminders", booked_at);
            }
          } catch (saveError) { await flagUnsaved(String(saveError)).catch(() => {}); }
        }
      } else {
        booking_error = b.error;
      }
    }

    // Recruiter + applicant details for the agent alert, the agent's copy of the
    // applicant email, and the Discord recruiting bot. Token-gated RPC — never
    // blocks the submission.
    type NotifyContext = {
      found: boolean;
      applicant_id?: string;
      first_name?: string;
      last_name?: string;
      email?: string;
      phone?: string;
      state?: string;
      licensed?: boolean;
      instagram_handle?: string;
      why_text?: string;
      requested_overview_at?: string | null;
      wants_one_on_one?: boolean;
      referred_by_name?: string | null;
      recruiter_id?: string | null;
      recruiter_name?: string | null;
      recruiter_email?: string | null;
    };
    let ctx: NotifyContext = { found: false };
    try {
      const { data: raw } = await (supabase as any).rpc("get_applicant_notify_context", {
        _token: res.token,
      });
      if (raw && typeof raw === "object") ctx = raw as NotifyContext;
    } catch (e) {
      console.error("get_applicant_notify_context failed", e);
    }

    const applicantName = `${data.first_name} ${data.last_name}`.trim();
    const isSelfReferral = data.referral_source === "self";
    const recruiterName = isSelfReferral
      ? "Found us directly"
      : ctx.recruiter_name?.trim() || ctx.referred_by_name?.trim() || data.referred_by_name || null;

    // Self-referrals have no recruiter on the record — the house recruiter
    // (configured in Admin → Settings) gets the alert so the lead isn't lost.
    let alertEmail = ctx.recruiter_email ?? null;
    let alertName = ctx.recruiter_name ?? null;
    let houseEmail: string | null = null;
    let houseName: string | null = null;
    if (!alertEmail || agency) {
      try {
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: setting } = await (supabaseAdmin as any)
          .from("system_settings")
          .select("value")
          .eq("key", "house_recruiter_profile_id")
          .maybeSingle();
        const houseId = setting?.value?.trim();
        if (houseId) {
          const { data: house } = await (supabaseAdmin as any)
            .from("profiles")
            .select("email, full_name")
            .eq("id", houseId)
            .maybeSingle();
          if (house?.email) {
            houseEmail = house.email;
            houseName = house.full_name ?? null;
            if (!alertEmail) {
              alertEmail = house.email;
              alertName = house.full_name ?? null;
            }
          }
        }
      } catch (e) {
        console.error("house recruiter lookup failed", e);
      }
    }

    // Trigger: application-submitted email (branches on licensing), with the
    // recruiting agent copied so they see exactly what their applicant got.
    await queueEmail(supabase as never, {
      to: data.email,
      toName: applicantName,
      applicantId: res.id,
      template: agency
        ? "application_agency"
        : res.success_page_type === "licensed"
          ? "application_licensed"
          : licensingCostReady === false
            ? "application_unlicensed_later"
            : "application_unlicensed",
      params: {
        firstName: data.first_name,
        licensed: res.success_page_type === "licensed",
        bookedAt: booked_at,
        confirmationToken: res.token,
        agencyTrack: agency?.track,
      },
      copyTo: ctx.recruiter_email
        ? { email: ctx.recruiter_email, name: ctx.recruiter_name }
        : null,
      copyForName: applicantName,
    });

    // Trigger: "you have a new applicant" alert to the recruiting agent.
    const noInterviewLabel = licensingCostReady === false && !booked_at ? "No interview — can't cover the licensing cost yet" : null;
    const scheduled = noInterviewLabel ?? scheduleLabel({
      requestedOverviewAt: ctx.requested_overview_at ?? null,
      wantsOneOnOne: !!ctx.wants_one_on_one,
    });
    const agencyDetails = agency?.track === "builder"
      ? [
          `Path: Builder`,
          `Current downlines: ${agency.team_size}`,
          `Monthly team production: ${agency.monthly_production}`,
          `Looking for: ${agency.builder_priorities.join(", ")}${agency.builder_priority_other ? ` (Other: ${agency.builder_priority_other})` : ""}`,
          ...extraLines,
        ].join("\n")
      : agency?.track === "owner"
        ? [
            `Path: Owner`,
            `Agency name: ${agency.agency_name}`,
            `Downlines / writers: ${agency.team_size}`,
            `Monthly team production: ${agency.monthly_production}`,
            `Current bottleneck: ${agency.bottleneck}`,
            `Needs help with: ${agency.help_needed}`,
            ...extraLines,
          ].join("\n")
        : undefined;
    const sendAlert = async (agentEmail: string, agentName: string | null) => {
      await sendAgentNewApplicant(supabase as never, {
        agentEmail,
        agentName,
        applicantId: res.id,
        applicantName,
        applicantEmail: data.email,
        applicantPhone: data.phone,
        state: data.state,
        licensed: res.success_page_type === "licensed",
        hasDownlines: !!data.has_downlines,
        instagramHandle: data.instagram_handle || undefined,
        whyText: data.why_text,
        dateOfBirth: data.date_of_birth ? formatBirthDate(data.date_of_birth) : undefined,
        scheduleLabel: scheduled,
        interviewAt: data.requested_overview_at ?? null,
        referredByName: recruiterName ?? undefined,
        applicantUrl: `${(process.env.VANTAGE_APP_URL || "https://vantage-financial.net").replace(/\/$/, "")}/portal/crm/${res.id}`,
        agencyTrack: agency?.track,
        agencySummary: agencyDetails,
      });
    };
    if (alertEmail) await sendAlert(alertEmail, alertName);
    if (agency && houseEmail && houseEmail.toLowerCase() !== (alertEmail ?? "").toLowerCase()) {
      await sendAlert(houseEmail, houseName);
    }

    // Trigger: Discord recruiting bot. No-ops when no webhook is configured.
    // Server-only module — loaded inside the handler so it never ships to the client.
    const { notifyNewRecruit } = await import("@/lib/discord.server");
    const discord = await notifyNewRecruit({
      firstName: data.first_name,
      lastName: data.last_name,
      recruiterName,
      licensed: res.success_page_type === "licensed",
      hasDownlines: !!data.has_downlines,
      requestedOverviewAt: ctx.requested_overview_at ?? null,
      wantsOneOnOne: !!ctx.wants_one_on_one,
      scheduleOverride: noInterviewLabel,
      state: data.state,
      agencyTrack: agency?.track ?? null,
      agencySummary: agency?.track === "builder"
        ? `${agency.team_size} downlines · ${agency.monthly_production} monthly · Priorities: ${agency.builder_priorities.join(", ")}${agency.builder_priority_other ? ` (${agency.builder_priority_other})` : ""}${extraLines.length ? `\n${extraLines.join("\n")}` : ""}`
        : agency?.track === "owner"
          ? `${agency.agency_name} · ${agency.team_size} downlines · ${agency.monthly_production} monthly · Bottleneck: ${agency.bottleneck} · Needs: ${agency.help_needed}${extraLines.length ? `\n${extraLines.join("\n")}` : ""}`
          : null,
    });
    // Record the outcome on the applicant timeline so a silent Discord failure
    // is visible in the CRM instead of vanishing into server logs.
    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await (supabaseAdmin as any).from("applicant_activities").insert({
        applicant_id: res.id,
        event_type: "discord_alert",
        summary: discord.ok
          ? "Discord recruiting alert posted"
          : discord.reason === "no_webhook"
            ? "Discord alert skipped — no webhook configured"
            : "Discord alert rejected by Discord",
        data: { ok: discord.ok, reason: discord.reason ?? null },
      });
    } catch (e) {
      console.error("discord activity log failed", e);
    }


    return { ...res, booked_at, booking_error };
  });



const evaluationSchema = z.object({
  applicant_id: z.string().uuid().optional().or(z.literal("")),
  email: z.string().trim().email().max(200),
  answers: z.record(z.string(), z.string()).default({}),
});

export const submitEvaluation = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => evaluationSchema.parse(data))
  .handler(async ({ data }) => {
    const supabase = serverClient();
    const { data: result, error } = await supabase.rpc("submit_evaluation", {
      payload: data as never,
    });
    if (error) throw new Error(error.message);
    const res = result as { id: string; matched: boolean; hired: boolean; licensed: boolean };

    // Trigger: conditional hire. Route through the stage engine so the record,
    // timeline, sequences, and the Selected email (with the single-use
    // "I've purchased my course" link) all stay in sync.
    if (res.hired) {
      try {
        const engine = await import("@/lib/recruiting/stage-engine.server");
        const applicant =
          (data.applicant_id ? await engine.loadApplicant(data.applicant_id) : null) ??
          (await engine.findApplicant(data.email));
        if (applicant) {
          await engine.logActivity(
            applicant.id,
            "evaluation_completed",
            "Evaluation Completed",
            { evaluation_id: res.id },
          );
          await engine.stopSequence(applicant.id, "interview_reminders", "evaluation_completed");
          await engine.applyStage({
            applicantId: applicant.id,
            stage: "interview-completed",
            reason: "evaluation_completed",
            patch: { evaluation_completed_at: new Date().toISOString() },
            sendKey: `hired:${applicant.id}`,
          });
          await engine.logActivity(applicant.id, "hired", "Conditionally Hired", {});
        }
      } catch (e) {
        console.error("evaluation hire automation failed", e);
      }
    }

    return res;
  });

export type EvaluationPrefill = {
  found: boolean;
  first_name?: string;
  last_name?: string;
  email?: string;
  licensed?: boolean;
  licensing_status?: string | null;
  already_hired?: boolean;
};

/** Resolve prefill fields for the evaluation form from an applicant UUID link. */
export const getEvaluationPrefill = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ applicant_id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const supabase = serverClient();
    // Generated types lag the new RPC — cast until types are regenerated.
    const { data: result, error } = await (supabase as any).rpc("get_evaluation_prefill", {
      _applicant_id: data.applicant_id,
    });
    if (error) throw new Error(error.message);
    return (result ?? { found: false }) as EvaluationPrefill;
  });

export type RecruiterOption = {
  id: string;
  full_name: string | null;
  avatar_url: string | null;
  recruiting_slug: string | null;
  team_name: string | null;
};

// Safe, debounced recruiter directory search for the public application form.
// Backed by the SECURITY DEFINER search_recruiters RPC (active + recruiting
// agents only, no PII). Never exposes the profiles table to the public.
export const searchRecruiters = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z.object({ q: z.string().trim().max(80).optional().or(z.literal("")) }).parse(data),
  )
  .handler(async ({ data }) => {
    const supabase = serverClient();
    const { data: rows, error } = await supabase.rpc("search_recruiters", { _q: data.q ?? "" });
    if (error) throw new Error(error.message);
    return (rows ?? []) as RecruiterOption[];
  });

// Resolve a single active recruiter from a referral slug (for link preselect).
export const getRecruiterBySlug = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z.object({ slug: z.string().trim().min(1).max(120) }).parse(data),
  )
  .handler(async ({ data }) => {
    const supabase = serverClient();
    const { data: rows, error } = await supabase.rpc("get_recruiter_by_slug", { _slug: data.slug });
    if (error) throw new Error(error.message);
    const row = (rows ?? [])[0];
    return (row ?? null) as RecruiterOption | null;
  });

type SchedulingContext = {
  found: boolean;
  first_name?: string;
  success_page_type?: "licensed" | "unlicensed";
  calendly_url?: string | null;
  contact_name?: string | null;
  contact_kind?: string | null;
  link_missing?: boolean;
  scheduling_status?: string;
};

export const getSchedulingContext = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ token: z.string().min(10).max(128) }).parse(data))
  .handler(async ({ data }) => {
    const supabase = serverClient();
    const { data: result, error } = await supabase.rpc("resolve_scheduling_context", {
      _token: data.token,
    });
    if (error) throw new Error(error.message);
    return (result ?? { found: false }) as SchedulingContext;
  });

export const markLicensedFallback = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ token: z.string().min(10).max(128) }).parse(data))
  .handler(async ({ data }) => {
    const supabase = serverClient();
    const { data: result, error } = await supabase.rpc("mark_licensed_fallback", { _token: data.token });
    if (error) throw new Error(error.message);
    return result as { ok: boolean; already?: boolean };
  });

export const markScheduled = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ token: z.string().min(10).max(128) }).parse(data))
  .handler(async ({ data }) => {
    const supabase = serverClient();
    const { data: result, error } = await supabase.rpc("mark_scheduled_by_token", { _token: data.token });
    if (error) throw new Error(error.message);
    return result as { matched: boolean; id?: string };
  });

export const markVslWatched = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ token: z.string().min(10).max(128) }).parse(data))
  .handler(async ({ data }) => {
    const supabase = serverClient();
    const { data: result, error } = await supabase.rpc("mark_vsl_watched_by_token", { _token: data.token });
    if (error) throw new Error(error.message);
    return result as { matched: boolean };
  });


export type OverviewBooking = {
  found: boolean;
  /** Calendly URL, deep-linked to the chosen slot and pre-filled when possible. */
  url: string | null;
  requested_overview_at: string | null;
  /** True when the applicant said none of the overview dates worked. */
  wants_one_on_one: boolean;
  /** Nearest leader's 1:1 Calendly link, pre-filled. */
  one_on_one_url: string | null;
};

/**
 * Resolve the one-tap Calendly confirm URL for an applicant's chosen overview
 * slot. Calendly does not allow third parties to create a booking on an
 * invitee's behalf, so the applicant confirms on Calendly — pre-filled.
 */
export const getOverviewBooking = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z.object({ token: z.string().min(10).max(128), base_url: z.string().max(600).default("") }).parse(data),
  )
  .handler(async ({ data }) => {
    const { buildPrefilledUrl } = await import("@/lib/calendly.server");
    const supabase = serverClient();
    const { data: result, error } = await (supabase as any).rpc("get_overview_prefill", {
      _token: data.token,
    });
    if (error) throw new Error(error.message);
    const row = (result ?? { found: false }) as {
      found: boolean;
      requested_overview_at?: string | null;
      first_name?: string | null;
      last_name?: string | null;
      email?: string | null;
      phone?: string | null;
      referrer_name?: string | null;
      wants_one_on_one?: boolean | null;
      one_on_one_url?: string | null;
    };
    if (!row.found)
      return {
        found: false,
        url: null,
        requested_overview_at: null,
        wants_one_on_one: false,
        one_on_one_url: null,
      } as OverviewBooking;
    const name = [row.first_name, row.last_name].filter(Boolean).join(" ").trim();
    const prefill = {
      name,
      email: row.email ?? null,
      token: data.token,
      phone: row.phone ?? null,
      referrerName: row.referrer_name ?? null,
    };
    return {
      found: true,
      requested_overview_at: row.requested_overview_at ?? null,
      wants_one_on_one: Boolean(row.wants_one_on_one),
      url: data.base_url
        ? buildPrefilledUrl(data.base_url, row.requested_overview_at ?? null, prefill, "one_on_one")
        : null,
      one_on_one_url: row.one_on_one_url
        ? buildPrefilledUrl(row.one_on_one_url, null, prefill, "one_on_one")
        : null,
    } as OverviewBooking;
  });
