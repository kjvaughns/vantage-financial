import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { canManageCalendar, CALENDAR_ROLES, audienceConflict } from "./rules";
const targetSchema = z.object({ ownerId: z.string().uuid().optional() });
const slug = z.string().trim().regex(/^[a-zA-Z0-9_-]+$/, "Use the event slug from your Cal.com link");
const eventSchema = z.object({ eventSlug: slug, format: z.enum(["one_on_one", "group"]), audience: z.enum(["both", "licensed", "unlicensed"]) });
const connectionSchema = targetSchema.extend({ username: z.string().trim().regex(/^[a-zA-Z0-9_-]+$/), apiKey: z.string().trim().max(1024).default(""), timezone: z.string().trim().refine((v) => { try { new Intl.DateTimeFormat("en-US", { timeZone: v }); return true; } catch { return false; } }, "Enter a valid timezone"), events: z.array(eventSchema).min(1).max(2) }).superRefine((v, ctx) => { const msg = audienceConflict(v.events.map((e) => e.audience)); if (msg) ctx.addIssue({ code: "custom", message: msg, path: ["events"] }); });
async function authorize(context: { supabase: import("@supabase/supabase-js").SupabaseClient<import("@/integrations/supabase/types").Database>; userId: string }, ownerId?: string) {
  const { data, error } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId);
  if (error) throw new Error("Could not check calendar permissions.");
  const owner = ownerId || context.userId;
  if (!canManageCalendar(context.userId, (data ?? []).map((r) => r.role), owner)) throw new Error("Only leaders can manage their own calendar; only a super admin can edit another leader's calendar.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [profile, roles] = await Promise.all([supabaseAdmin.from("profiles").select("is_active").eq("id", owner).single(), supabaseAdmin.from("user_roles").select("role").eq("user_id", owner)]);
  if (profile.error || roles.error || !profile.data?.is_active || !roles.data?.some((r) => CALENDAR_ROLES.includes(r.role))) throw new Error("Choose an active leader or manager.");
  return { owner, admin: supabaseAdmin };
}
type EventSetting = { eventSlug: string; format: "one_on_one" | "group"; audience: "both" | "licensed" | "unlicensed" };
export const getInterviewCalendarSettings = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => targetSchema.parse(input)).handler(async ({ context, data }) => {
  const { owner, admin } = await authorize(context, data.ownerId);
  const { data: rows, error } = await admin.from("interview_calendars").select("username,event_slug,timezone,interview_format,audience").eq("owner_id", owner).eq("purpose", "interview").eq("enabled", true).order("created_at");
  if (error) throw new Error("Could not load calendar settings.");
  const first = rows?.[0];
  if (!first && await isCompanyOwner(admin, owner)) {
    // The company account books through the built-in company calendar until its events are saved here.
    const { primaryCalendar } = await import("./calendar.server");
    const c = primaryCalendar();
    return { username: c.username, timezone: c.timezone, events: [{ eventSlug: c.eventSlug, format: "one_on_one", audience: "both" }] as EventSetting[], connected: !!c.apiKey };
  }
  const events: EventSetting[] = (rows ?? []).map((r) => ({ eventSlug: r.event_slug, format: r.interview_format === "group" ? "group" : "one_on_one", audience: (["licensed", "unlicensed"].includes(r.audience) ? r.audience : "both") as EventSetting["audience"] }));
  return { username: first?.username ?? "", timezone: first?.timezone ?? "America/Chicago", events, connected: !!first };
});
const COMPANY_OWNER_EMAIL = "kjvaughns13@gmail.com";
async function isCompanyOwner(admin: Awaited<ReturnType<typeof authorize>>["admin"], owner: string) {
  const { data } = await admin.from("profiles").select("email").eq("id", owner).maybeSingle();
  return data?.email?.toLowerCase() === COMPANY_OWNER_EMAIL;
}
async function storedKey(admin: Awaited<ReturnType<typeof authorize>>["admin"], owner: string) {
  const { decryptApiKey, primaryCalendar } = await import("./calendar.server");
  const { data: row, error } = await admin.from("interview_calendars").select("encrypted_api_key").eq("owner_id", owner).eq("purpose", "interview").eq("enabled", true).limit(1).maybeSingle();
  if (error) throw new Error("Could not read calendar connection.");
  if (row) return decryptApiKey(row.encrypted_api_key);
  return (await isCompanyOwner(admin, owner)) ? primaryCalendar().apiKey : "";
}
export const testInterviewCalendar = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => connectionSchema.parse(input)).handler(async ({ context, data }) => {
  const { owner, admin } = await authorize(context, data.ownerId);
  const { validateConnection } = await import("./calendar.server");
  const apiKey = data.apiKey || await storedKey(admin, owner);
  if (!apiKey) throw new Error("Enter your Cal.com API key.");
  for (const e of data.events) await validateConnection({ username: data.username, eventSlug: e.eventSlug, timezone: data.timezone, apiKey, format: e.format });
  return { ok: true };
});
export const saveInterviewCalendar = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => connectionSchema.parse(input)).handler(async ({ context, data }) => {
  const { owner, admin } = await authorize(context, data.ownerId);
  const { encryptApiKey, validateConnection } = await import("./calendar.server");
  const apiKey = data.apiKey || await storedKey(admin, owner);
  if (!apiKey) throw new Error("Enter your Cal.com API key.");
  const encrypted = await encryptApiKey(apiKey);
  const events = [];
  for (const e of data.events) {
    const eventId = await validateConnection({ username: data.username, eventSlug: e.eventSlug, timezone: data.timezone, apiKey, format: e.format });
    events.push({ username: data.username, slug: e.eventSlug, event_id: eventId, timezone: data.timezone, encrypted_key: encrypted, format: e.format, audience: e.audience });
  }
  // Atomic replacement retains old calendar versions for existing booking UIDs.
  const { error } = await admin.rpc("replace_interview_calendars", { _owner: owner, _events: events });
  if (error) throw new Error("Could not save this calendar. Please try again.");
  return { ok: true };
});
export const disconnectInterviewCalendar = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => targetSchema.parse(input)).handler(async ({ context, data }) => {
  const { owner, admin } = await authorize(context, data.ownerId);
  const { error } = await admin.from("interview_calendars").update({ enabled: false }).eq("owner_id", owner).eq("purpose", "interview").eq("enabled", true);
  if (error) throw new Error("Could not disconnect this calendar.");
  return { ok: true };
});

const groupSchema = z.object({ eventSlug: z.string().trim().regex(/^[a-zA-Z0-9_-]+$/) });
async function requireSuperAdmin(context: { supabase: import("@supabase/supabase-js").SupabaseClient<import("@/integrations/supabase/types").Database>; userId: string }) {
  const { data, error } = await context.supabase.from("user_roles").select("role").eq("user_id", context.userId);
  if (error) throw new Error("Could not check permissions.");
  if (!(data ?? []).some((r) => r.role === "super_admin")) throw new Error("Only a super admin can manage the unlicensed group session.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}
export const getUnlicensedGroupSettings = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const admin = await requireSuperAdmin(context);
  const { data: row, error } = await admin.from("interview_calendars").select("event_slug").eq("purpose", "unlicensed_group").eq("enabled", true).maybeSingle();
  if (error) throw new Error("Could not load group session settings.");
  return { eventSlug: row?.event_slug ?? "", connected: !!row };
});
export const saveUnlicensedGroupCalendar = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((input: unknown) => groupSchema.parse(input)).handler(async ({ context, data }) => {
  const admin = await requireSuperAdmin(context);
  const { encryptApiKey, validateConnection, primaryCalendar } = await import("./calendar.server");
  const company = primaryCalendar();
  if (!company.apiKey) throw new Error("The company Cal.com account is not configured.");
  const eventTypeId = await validateConnection({ username: company.username, eventSlug: data.eventSlug, apiKey: company.apiKey, timezone: company.timezone, format: "group" });
  const encrypted = await encryptApiKey(company.apiKey);
  // Retire the previous version instead of deleting it so booked sessions can still be rescheduled.
  const { error: offError } = await admin.from("interview_calendars").update({ enabled: false }).eq("purpose", "unlicensed_group").eq("enabled", true);
  if (offError) throw new Error("Could not update the group session.");
  const { error } = await admin.from("interview_calendars").insert({ owner_id: context.userId, purpose: "unlicensed_group", username: company.username, event_slug: data.eventSlug, event_type_id: eventTypeId, timezone: company.timezone, encrypted_api_key: encrypted, interview_format: "group" });
  if (error) throw new Error("Could not save the group session.");
  return { ok: true };
});
export const disconnectUnlicensedGroupCalendar = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  const admin = await requireSuperAdmin(context);
  const { error } = await admin.from("interview_calendars").update({ enabled: false }).eq("purpose", "unlicensed_group").eq("enabled", true);
  if (error) throw new Error("Could not turn off the group session.");
  return { ok: true };
});
