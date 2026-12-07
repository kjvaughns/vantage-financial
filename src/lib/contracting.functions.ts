import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { CONTRACTING_STAGES, REQUEST_TYPES } from "./contracting";

/** All reads are caller-scoped: RLS limits agents to themselves, leaders to their downline, admins to everyone. */
export const getContractingData = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const sb = context.supabase;
    const [roles, carriers, levels, levelComp, agentLevels, contracts, requests, descendants] = await Promise.all([
      sb.from("user_roles").select("role").eq("user_id", context.userId),
      sb.from("carriers").select("*").order("name"),
      sb.from("agency_levels").select("*").order("sort_order"),
      sb.from("carrier_level_comp").select("*"),
      sb.from("agent_levels").select("profile_id, agency_level_id"),
      sb.from("agent_contracts").select("*"),
      sb.from("contracting_requests").select("*").order("created_at", { ascending: false }).limit(500),
      sb.rpc("descendant_ids", { _root: context.userId }),
    ]);
    for (const r of [roles, carriers, levels, levelComp, agentLevels, contracts, requests]) if (r.error) throw new Error(r.error.message);
    const roleList = (roles.data ?? []).map((r) => r.role as string);
    const isAdmin = roleList.includes("admin") || roleList.includes("super_admin");
    const canManage = isAdmin || roleList.includes("leader") || roleList.includes("manager");
    let profilesQ = sb.from("profiles").select("id, full_name, first_name, last_name, npn, parent_user_id, manager_id, is_active").eq("is_active", true);
    if (!isAdmin) {
      const ids = [context.userId, ...((descendants.data ?? []) as { id: string }[]).map((d) => d.id)];
      profilesQ = profilesQ.in("id", ids);
    }
    const profiles = await profilesQ.limit(2000);
    if (profiles.error) throw new Error(profiles.error.message);
    const agents = (profiles.data ?? []).map((p) => ({
      id: p.id,
      name: p.full_name || [p.first_name, p.last_name].filter(Boolean).join(" ") || "Unnamed agent",
      npn: p.npn,
      upline_id: p.parent_user_id ?? p.manager_id,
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
      levels: levels.data ?? [],
      levelComp: levelComp.data ?? [],
      agentLevels: agentLevels.data ?? [],
      contracts: contracts.data ?? [],
      requests: requests.data ?? [],
      events: events.data ?? [],
      agents,
    };
  });

const carrierSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1).max(120),
  contract_level_pct: z.number().min(0).max(300).nullable(),
  status: z.string().trim().min(1).max(40),
  advance_structure: z.string().trim().max(500).nullable(),
  carrier_debt: z.number().min(0),
  contacts: z.array(z.object({ name: z.string().max(120), role: z.string().max(120), email: z.string().max(200), phone: z.string().max(60) })).max(20),
  notes: z.string().max(4000).nullable(),
  portal_url: z.string().trim().url().max(500).nullable().or(z.literal("").transform(() => null)),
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

export const saveAgencyLevel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ name: z.string().trim().min(1).max(60), sort_order: z.number().int() }).parse(d))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.from("agency_levels").insert(data);
    if (error) throw new Error(error.code === "42501" ? "Only admins can add levels." : error.message);
    return { ok: true };
  });

export const saveLevelComp = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ carrier_id: z.string().uuid(), agency_level_id: z.string().uuid(), comp_pct: z.number().min(0).max(300) }).parse(d))
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.from("carrier_level_comp").upsert(data);
    if (error) throw new Error(error.code === "42501" ? "Only admins can set level comp." : error.message);
    return { ok: true };
  });

export const createContractingRequest = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      type: z.enum(REQUEST_TYPES),
      profile_id: z.string().uuid(),
      carrier_id: z.string().uuid().nullable(),
      note: z.string().max(2000),
      comp_pct: z.number().min(0).max(300).nullable(),
      writing_number: z.string().max(80).nullable(),
    }).parse(d),
  )
  .handler(async ({ context, data }) => {
    const payload: Record<string, string | number> = {};
    if (data.comp_pct != null) payload["comp_pct"] = data.comp_pct;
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

export const setAgentLevel = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ profile_id: z.string().uuid(), level_id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const { data: n, error } = await context.supabase.rpc("set_agent_level", { _profile: data.profile_id, _level: data.level_id });
    if (error) throw new Error(error.message);
    return { requestsOpened: n ?? 0 };
  });
