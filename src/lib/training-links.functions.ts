import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { trainingLinksSchema } from "./training-links";

export const getTrainingLinks = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.from("system_settings").select("value").eq("key", "training_reference_links").maybeSingle();
    if (error) throw new Error("Couldn't load training links.");
    return trainingLinksSchema.parse(data?.value ? JSON.parse(data.value) : { script: "", objections: "" });
  });

export const saveTrainingLinks = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => trainingLinksSchema.parse(data))
  .handler(async ({ context, data }) => {
    const { data: allowed, error: roleError } = await context.supabase.rpc("is_admin", { _user_id: context.userId });
    if (roleError || !allowed) throw new Error("Only administrators can edit training links.");
    const { error } = await context.supabase.from("system_settings").upsert({ key: "training_reference_links", value: JSON.stringify(data), updated_at: new Date().toISOString() });
    if (error) throw new Error("Couldn't save training links.");
    return data;
  });