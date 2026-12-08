import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { CONTRACTING_STAGES, REQUEST_TYPES, normalizeCarrierPortalUrl } from "./contracting";

/** All reads are caller-scoped: RLS limits agents to themselves, leaders to their downline, admins to everyone. */
export const getContractingData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = context.supabase;
    const [roles, carriers, positions, contracts, requests, descendants] = await Promise.all([
      sb.from("user_roles").select("role").eq("user_id", context.userId),
      sb.from("carriers").select("*").order("name"),
      sb.from("positions").select("key, label, short_code, rank").order("rank"),
      sb.from("agent_contracts").select("*"),
      sb.from("contracting_requests").select("*").order("created_at", { ascending: false }).limit(500),
      sb.rpc("descendant_ids", { _root: context.userId }),
    ]);
    for (const r of [roles, carriers, positions, contracts, requests]) if (r.error) throw new Error(r.error.message);
    const roleList = (roles.data ?? []).map((r) => r.role as string);
    const isAdmin = roleList.includes("admin") || roleList.includes("super_admin");
    const canManage = isAdmin || roleList.includes("leader") || roleList.includes("manager");
    let profilesQ = sb.from("profiles").select("id, full_name, first_name, last_name, npn, email, phone, parent_user_id, manager_id, is_active, position_key").eq("is_active", true);
    if (!isAdmin) {
      const ids = [context.userId, ...((descendants.data ?? []) as { id: string }[]).map((d) => d.id)];
      profilesQ = profilesQ.in("id", ids);
    }
    const profiles = await profilesQ.limit(2000);
    if (profiles.error) throw new Error(profiles.error.message);
    const profileIds = (profiles.data ?? []).map((p) => p.id);
    const apps = profileIds.length
      ? await sb.from("applicants").select("id, portal_profile_id, created_at").in("portal_profile_id", profileIds).order("created_at", { ascending: false })
      : { data: [], error: null };
    const applicantFor = new Map<string, string>();
    for (const a of apps.data ?? []) if (a.portal_profile_id && !applicantFor.has(a.portal_profile_id)) applicantFor.set(a.portal_profile_id, a.id);
    const agents = (profiles.data ?? []).map((p) => ({
      id: p.id,
      name: p.full_name || [p.first_name, p.last_name].filter(Boolean).join(" ") || "Unnamed agent",
      npn: p.npn,
      email: p.email,
      phone: p.phone,
      upline_id: p.parent_user_id ?? p.manager_id,
      position_key: p.position_key,
      applicant_id: applicantFor.get(p.id) ?? null,
    }));
    const requestIds = (requests.data ?? []).map((r) => r.id);
    const events = requestIds.length
      ? await sb.from("contracting_request_events").select("*").in("request_id", requestIds).order("created_at")
      : { data: [], error: null };
    if (events.error) throw new Error(events.error.message);
    return {
      me: context.userId,
      isAdmin,
      canManage,
      carriers: carriers.data ?? [],
      positions: positions.data ?? [],
      contracts: contracts.data ?? [],
      requests: requests.data ?? [],
      events: events.data ?? [],
      agents,
    };
  });

const carrierSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(120),
  status: z.string().trim().min(1).max(40),
  advance_structure: z.string().trim().max(500).nullable(),
  carrier_debt: z.number().min(0),
  contacts: z.array(z.object({ name: z.string().max(120), role: z.string().max(120), email: z.string().max(200), phone: z.string().max(60) })).max(20),
  notes: z.string().max(4000).nullable(),
  portal_url: z.string().trim().max(500).nullable().transform((value, ctx) => {
    try {
      return normalizeCarrierPortalUrl(value);
    } catch (error) {
      ctx.addIssue({ code: "custom", message: error instanceof Error ? error.message : "Enter a valid carrier website." });
      return z.NEVER;
    }
  }),
  turnaround: z.string().trim().max(80).nullable(),
  pay_frequency: z.string().trim().max(80).nullable(),
  support_phone: z.string().trim().max(60).nullable(),
});

export const saveCarrier = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => carrierSchema.parse(d))
  .handler(async ({ context, data }) => {
    const { id, ...row } = data;
    const res = id
      ? await context.supabase.from("carriers").update({ ...row, updated_at: new Date().toISOString() }).eq("id", id).select("id").single()
      : await context.supabase.from("carriers").insert(row).select("id").single();
    if (res.error) throw new Error(res.error.code === "42501" || res.error.code === "PGRST116" ? "Only admins can edit carriers." : res.error.message);
    return { id: res.data.id };
  });

export const createContractingRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      type: z.enum(REQUEST_TYPES),
      profile_id: z.string().uuid(),
      carrier_id: z.string().uuid().nullable(),
      note: z.string().max(2000),
      writing_number: z.string().max(80).nullable(),
    }).parse(d),
  )
  .handler(async ({ context, data }) => {
    const payload: Record<string, string> = {};
    if (data.writing_number) payload["writing_number"] = data.writing_number;
    const { data: id, error } = await context.supabase.rpc("create_contracting_request", {
      _type: data.type, _profile: data.profile_id, _carrier: data.carrier_id as string, _note: data.note, _payload: payload,
    });
    if (error) throw new Error(error.message);
    return { id };
  });

export const advanceContractingRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), stage: z.enum(CONTRACTING_STAGES), note: z.string().max(2000) }).parse(d))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.rpc("advance_contracting_request", { _id: data.id, _stage: data.stage, _note: data.note });
    if (error) throw new Error(error.message);
    return { ok: true };
  });


export const setWritingNumber = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), writing_number: z.string().max(80) }).parse(d))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.rpc("set_contract_writing_number", { _contract: data.id, _writing: data.writing_number });
    if (error) throw new Error(error.code === "42501" ? "You can only edit writing numbers for your own team." : error.message);
    return { ok: true };
  });

export const setContractStatus = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ id: z.string().uuid(), status: z.enum(["pending", "appointed", "released", "terminated"]) }).parse(d))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.rpc("set_contract_status", { _contract: data.id, _status: data.status });
    if (error) throw new Error(error.code === "42501" ? "You can only change statuses for your own team." : error.message);
    return { ok: true };
  });

export const addAgentContract = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({
    profile_id: z.string().uuid(),
    carrier_id: z.string().uuid(),
    status: z.enum(["pending", "appointed", "released", "terminated"]),
    writing_number: z.string().max(80),
  }).parse(d))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.rpc("add_agent_contract", { _profile: data.profile_id, _carrier: data.carrier_id, _status: data.status, _writing: data.writing_number });
    if (error) throw new Error(error.code === "42501" ? "You can only add carriers for your own team." : error.message);
    return { ok: true };
  });
