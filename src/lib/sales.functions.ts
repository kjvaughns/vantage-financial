import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { computeScriptScore, fileExt, saleFileName, type ChecklistItem, type ItemResult } from "@/lib/sales-compliance";

const LIST_COLS = "id, agent_profile_id, client_name, client_state, sold_on, carrier_id, monthly_premium, status, status_error, score, score_band, review_status, drive_url, created_at, call_group_id, call_index, call_count";

async function isAdmin(ctx: any) {
  const { data } = await ctx.supabase.rpc("is_admin", { _user_id: ctx.userId });
  return !!data;
}

async function names(ids: string[]) {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  if (!ids.length) return new Map<string, string>();
  const { data } = await (supabaseAdmin as any).rpc("profile_display_names", { _ids: ids });
  return new Map<string, string>((data ?? []).map((r: any) => [r.id, r.name]));
}

/** People the caller may log a sale for: themselves, their downline, or everyone for admins. */
async function loggableAgents(me: string, admin: boolean): Promise<{ id: string; name: string }[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const sb = supabaseAdmin as any;
  let ids: string[];
  if (admin) {
    const { data } = await sb.from("profiles").select("id");
    ids = (data ?? []).map((r: any) => r.id);
  } else {
    const { data } = await sb.rpc("descendant_ids", { _root: me });
    ids = (data ?? []).map((r: any) => (typeof r === "string" ? r : r.descendant_ids ?? r.id)).filter(Boolean);
  }
  ids = [...new Set([me, ...ids])];
  const n = await names(ids);
  return ids.map((id) => ({ id, name: n.get(id) ?? "Agent" })).sort((a, b) => (a.id === me ? -1 : b.id === me ? 1 : a.name.localeCompare(b.name)));
}

async function activeChecklist(sb: any): Promise<ChecklistItem[]> {
  const { data, error } = await sb.from("compliance_checklist_items").select("*").eq("active", true).order("sort");
  if (error) throw new Error(error.message);
  return data ?? [];
}

export const listSales = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ scope: z.enum(["mine", "team"]) }).parse(d))
  .handler(async ({ data, context }) => {
    let q = context.supabase.from("sales").select(LIST_COLS).order("sold_on", { ascending: false }).order("created_at", { ascending: false }).limit(1000);
    if (data.scope === "mine") q = q.eq("agent_profile_id", context.userId);
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    const { data: carriers } = await context.supabase.from("carriers").select("id, name, status").order("name");
    const n = await names([...new Set((rows ?? []).map((r: any) => r.agent_profile_id))]);
    const admin = await isAdmin(context);
    return {
      me: context.userId,
      admin,
      agents: await loggableAgents(context.userId, admin),
      carriers: (carriers ?? []) as { id: string; name: string; status: string }[],
      sales: (rows ?? []).map((r: any) => ({ ...r, monthly_premium: r.monthly_premium == null ? null : Number(r.monthly_premium), agent_name: n.get(r.agent_profile_id) ?? "Agent" })) as SaleRow[],
    };
  });

export type SaleRow = {
  id: string; agent_profile_id: string; agent_name: string; client_name: string; client_state: string; sold_on: string;
  carrier_id: string | null; monthly_premium: number | null; status: string; status_error: string | null; score: number | null;
  score_band: string | null; review_status: string; drive_url: string | null; created_at: string; call_group_id: string | null; call_index: number; call_count: number;
};

const createSchema = z.object({
  client_name: z.string().trim().min(1).max(120),
  client_state: z.string().trim().length(2),
  sold_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  carrier_id: z.string().uuid().nullable(),
  monthly_premium: z.number().min(0).max(100000).nullable(),
  notes: z.string().trim().max(2000).nullable(),
  drive_url: z.string().trim().url().max(2000).nullable(),
  storage_path: z.string().max(400).nullable(),
  mime_type: z.string().max(100).nullable(),
  agent_profile_id: z.string().uuid().nullable().optional(),
  call_group_id: z.string().uuid().nullable().optional(),
  add_to_sale_id: z.string().uuid().nullable().optional(),
  call_index: z.number().int().min(1).max(20).optional(),
  call_count: z.number().int().min(1).max(20).optional(),
}).refine((v) => v.drive_url || v.storage_path, "Add a recording file or a Google Drive link.");

export const createSale = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => createSchema.parse(d))
  .handler(async ({ data, context }) => {
    if (data.storage_path && !data.storage_path.startsWith(`${context.userId}/`)) throw new Error("Invalid recording file.");
    const { agent_profile_id: _ignored, add_to_sale_id: addTo, ...fields } = data;
    let agentId = data.agent_profile_id || context.userId;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;
    let groupId: string | null = null;
    if (addTo) {
      // Adding a recording to a sale that's already posted: copy its details and join its call group.
      const { data: parent, error: pe } = await context.supabase.from("sales").select("id, agent_profile_id, client_name, client_state, sold_on, carrier_id, monthly_premium, call_group_id").eq("id", addTo).maybeSingle();
      if (pe) throw new Error(pe.message);
      if (!parent) throw new Error("Sale not found.");
      const p: any = parent;
      agentId = p.agent_profile_id;
      groupId = p.call_group_id ?? p.id;
      if (!p.call_group_id) await sb.from("sales").update({ call_group_id: groupId }).eq("id", p.id);
      const { data: last } = await sb.from("sales").select("call_index").eq("call_group_id", groupId).order("call_index", { ascending: false }).limit(1).maybeSingle();
      Object.assign(fields, { client_name: p.client_name, client_state: p.client_state, sold_on: p.sold_on, carrier_id: p.carrier_id, monthly_premium: p.monthly_premium, call_group_id: groupId, call_index: ((last as any)?.call_index ?? 1) + 1 });
    }
    const insert = { ...fields, client_state: fields.client_state.toUpperCase(), agent_profile_id: agentId, status: "processing", review_status: "new" };
    let row: { id: string };
    if (agentId === context.userId) {
      const r = await context.supabase.from("sales").insert(insert as any).select("id").single();
      if (r.error) throw new Error(r.error.message);
      row = r.data as any;
    } else {
      // Logging for someone else: only admins or that agent's upline may do it.
      const admin = await isAdmin(context);
      const { data: below } = admin ? { data: true } : await context.supabase.rpc("is_descendant", { _ancestor: context.userId, _target: agentId } as any);
      if (!below) throw new Error("You can only log sales for agents on your team.");
      const r = await sb.from("sales").insert(insert).select("id").single();
      if (r.error) throw new Error(r.error.message);
      row = r.data;
    }
    if (groupId) {
      const { count } = await sb.from("sales").select("id", { count: "exact", head: true }).eq("call_group_id", groupId);
      await sb.from("sales").update({ call_count: count ?? 1 }).eq("call_group_id", groupId);
    }
    const patch: Record<string, unknown> = {};
    let path = data.storage_path;
    if (!path && data.drive_url) {
      const { copyDriveRecording } = await import("@/lib/sales.server");
      const copied = await copyDriveRecording(sb, data.drive_url, `${context.userId}/${row.id}`);
      if (copied) { path = copied.path; patch.storage_path = copied.path; patch.mime_type = copied.mime; }
    }
    try {
      const { submitTranscription } = await import("@/lib/academy/transcribe.server");
      let src = data.drive_url ?? "";
      if (path) {
        const { data: s } = await sb.storage.from("sales-recordings").createSignedUrl(path, 60 * 60 * 24);
        src = s?.signedUrl ?? src;
      }
      patch.transcript_job_id = await submitTranscription(src);
    } catch (e) {
      patch.status = "failed";
      patch.status_error = e instanceof Error ? e.message : "Transcription couldn't start.";
    }
    await sb.from("sales").update(patch).eq("id", row.id);
    return { id: row.id as string };
  });

/** Advances transcription → scoring. Called by polling while a sale is processing. */
export const refreshSale = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: sale, error } = await context.supabase.from("sales").select("id, status, transcript_job_id, transcript_text, transcript_segments, call_group_id, call_index").eq("id", data.id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!sale) throw new Error("Sale not found.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const sb = supabaseAdmin as any;
    let s: any = sale;
    if (s.status === "processing" && s.transcript_job_id) {
      const { fetchTranscription } = await import("@/lib/academy/transcribe.server");
      const t = await fetchTranscription(s.transcript_job_id);
      if (t.status === "failed") {
        await sb.from("sales").update({ status: "failed", status_error: t.error ?? "Transcription failed." }).eq("id", s.id);
        return { status: "failed" };
      }
      if (t.status !== "completed") return { status: "processing" };
      s = { ...s, status: "transcribed", transcript_text: t.text, transcript_segments: t.segments };
      await sb.from("sales").update({ status: "transcribed", transcript_text: t.text, transcript_segments: t.segments }).eq("id", s.id);
    }
    if (s.status === "transcribed") {
      const items = await activeChecklist(context.supabase);
      const { timedTranscript } = await import("@/lib/coach.server");
      const { scoreCompliance } = await import("@/lib/sales.server");
      const one = (c: any) => (c.transcript_segments?.length ? timedTranscript(c.transcript_segments) : (c.transcript_text ?? ""));
      // Every call with this client counts toward one score, so a later call can fill in what an earlier one missed.
      let calls: any[] = [s];
      if (s.call_group_id) {
        const { data: g } = await sb.from("sales").select("id, status, call_index, transcript_text, transcript_segments").eq("call_group_id", s.call_group_id).in("status", ["transcribed", "scored"]).order("call_index");
        calls = (g ?? []).map((c: any) => (c.id === s.id ? { ...c, ...s } : c));
        if (!calls.some((c) => c.id === s.id)) calls.push(s);
      }
      const multi = calls.length > 1;
      const text = multi ? calls.map((c) => `=== Call ${c.call_index} ===\n${one(c)}`).join("\n\n") : one(s);
      try {
        const { results, summary } = await scoreCompliance(text, items);
        const { score, band } = computeScriptScore(items, results);
        const snapshot = items.map((i) => {
          const r = results.find((x) => x.item_id === i.id) ?? { item_id: i.id, met: false, timestamp_ms: null, evidence: "" };
          return { ...r, timestamp_ms: multi ? null : r.timestamp_ms, label: i.label, required: i.required };
        });
        await sb.from("sales").update({ status: "scored", compliance_results: snapshot, compliance_summary: summary, score, score_band: band, status_error: null }).in("id", calls.map((c) => c.id));
        return { status: "scored" };
      } catch (e) {
        await sb.from("sales").update({ status_error: e instanceof Error ? e.message : "Scoring failed." }).eq("id", s.id);
        return { status: "transcribed" };
      }
    }
    return { status: s.status as string };
  });

export const getSale = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: s, error } = await context.supabase.from("sales").select("*").eq("id", data.id).maybeSingle();
    if (error) throw new Error(error.message);
    if (!s) throw new Error("Sale not found.");
    const admin = await isAdmin(context);
    const n = await names([s.agent_profile_id, s.reviewed_by].filter(Boolean) as string[]);
    const { data: carrier } = s.carrier_id ? await context.supabase.from("carriers").select("name").eq("id", s.carrier_id).maybeSingle() : { data: null };
    let playUrl: string | null = null;
    let downloadUrl: string | null = null;
    const agentName = n.get(s.agent_profile_id) ?? "Agent";
    if (s.storage_path) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const st = (supabaseAdmin as any).storage.from("sales-recordings");
      const base = saleFileName(agentName, s.client_name, s.client_state, s.sold_on, fileExt(s.storage_path, s.mime_type));
      const fname = (s.call_count ?? 1) > 1 ? base.replace(/(\.[^.]+)$/, `_Call${s.call_index}$1`) : base;
      playUrl = (await st.createSignedUrl(s.storage_path, 60 * 60 * 6)).data?.signedUrl ?? null;
      downloadUrl = (await st.createSignedUrl(s.storage_path, 60 * 60, { download: fname })).data?.signedUrl ?? null;
    }
    return {
      sale: {
        ...s,
        monthly_premium: s.monthly_premium == null ? null : Number(s.monthly_premium),
        compliance_results: (s.compliance_results ?? null) as (ItemResult & { label: string; required: boolean })[] | null,
        transcript_segments: (s.transcript_segments ?? null) as { start: number; end: number; text: string; speaker?: string | null }[] | null,
        agent_name: agentName,
        carrier_name: (carrier as any)?.name ?? null,
        reviewer_name: s.reviewed_by ? n.get(s.reviewed_by) ?? null : null,
      },
      playUrl,
      downloadUrl,
      canReview: admin || s.agent_profile_id !== context.userId,
    };
  });

export const reviewSale = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid(), review_status: z.enum(["new", "reviewed", "flagged"]), review_note: z.string().trim().max(2000).nullable() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: s } = await context.supabase.from("sales").select("id, agent_profile_id").eq("id", data.id).maybeSingle();
    if (!s) throw new Error("Sale not found.");
    if (s.agent_profile_id === context.userId && !(await isAdmin(context))) throw new Error("You can't review your own sale.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await (supabaseAdmin as any).from("sales").update({ review_status: data.review_status, review_note: data.review_note, reviewed_by: context.userId, reviewed_at: new Date().toISOString() }).eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const rescoreSale = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    if (!(await isAdmin(context))) throw new Error("Only admins can re-score.");
    const { data: s } = await context.supabase.from("sales").select("id, status, transcript_text").eq("id", data.id).maybeSingle();
    if (!s?.transcript_text) throw new Error("This sale has no transcript yet.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    await (supabaseAdmin as any).from("sales").update({ status: "transcribed" }).eq("id", data.id);
    return { ok: true };
  });

export const listChecklist = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("compliance_checklist_items").select("*").order("sort");
    if (error) throw new Error(error.message);
    return (data ?? []) as ChecklistItem[];
  });

export const saveChecklistItem = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid().nullable(), label: z.string().trim().min(1).max(200), guidance: z.string().trim().max(1000), required: z.boolean(), active: z.boolean(), sort: z.number().int() }).parse(d))
  .handler(async ({ data, context }) => {
    const { id, ...rest } = data;
    const { error } = id
      ? await context.supabase.from("compliance_checklist_items").update(rest).eq("id", id)
      : await context.supabase.from("compliance_checklist_items").insert(rest);
    if (error) throw new Error(error.message.includes("row-level") ? "Only admins can edit the checklist." : error.message);
    return { ok: true };
  });
