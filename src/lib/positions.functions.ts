import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export const listPositions = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("positions").select("*").order("rank");
    if (error) throw new Error(error.message);
    return data ?? [];
  });

export const setPosition = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) =>
    z.object({
      profile_id: z.string().uuid(),
      position: z.string().min(1).max(20),
      note: z.string().max(1000).default(""),
      checked: z.array(z.string().max(300)).max(20).default([]),
    }).parse(d),
  )
  .handler(async ({ context, data }) => {
    const { error } = await context.supabase.rpc("set_position", {
      _profile: data.profile_id, _position: data.position, _note: data.note, _checked: data.checked,
    });
    if (error) throw new Error(error.code === "42501" ? "Only admins can change positions." : error.message);
    return { ok: true };
  });

export const getPositionHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => z.object({ profile_id: z.string().uuid() }).parse(d))
  .handler(async ({ context, data }) => {
    const { data: rows, error } = await context.supabase
      .from("position_changes").select("*").eq("profile_id", data.profile_id).order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    const ids = [...new Set((rows ?? []).map((r) => r.changed_by).filter((x): x is string => !!x))];
    const names: Record<string, string> = {};
    if (ids.length) {
      const { data: n } = await context.supabase.rpc("profile_display_names", { _ids: ids });
      for (const r of n ?? []) names[r.id] = r.name;
    }
    return (rows ?? []).map((r) => ({ ...r, changed_by_name: r.changed_by ? names[r.changed_by] ?? null : null }));
  });
