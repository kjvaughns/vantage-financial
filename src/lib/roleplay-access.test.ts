import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
vi.mock("./training-learning.server", () => ({ assertTrainingQuizPassed: vi.fn() }));
import { assertRoleplayAccess } from "./roleplay-access.server";
import { assertTrainingQuizPassed } from "./training-learning.server";

function client(active: boolean, onboarded = false) {
  const calls: string[] = [];
  const from = (table: string) => {
    calls.push(table);
    const data = table === "profiles" ? { is_active: active } : table === "training_days" ? { id: "day", is_release: false, is_published: true } : { onboarding_completed_at: onboarded ? "2026-11-28" : null, training_unlocked_at: null };
    const query = { select: () => query, eq: () => query, order: () => query, limit: () => query, maybeSingle: async () => ({ data, error: null }) };
    return query;
  };
  return { db: { from } as unknown as SupabaseClient<Database>, calls };
}
describe("On-demand access", () => {
  it("lets active users practice before onboarding without daily quiz gates", async () => {
    vi.mocked(assertTrainingQuizPassed).mockClear();
    const c = client(true);
    await expect(assertRoleplayAccess(c.db, "owner", "day", true)).resolves.toMatchObject({ id: "day" });
    expect(c.calls).toEqual(["profiles", "training_days"]);
    expect(assertTrainingQuizPassed).not.toHaveBeenCalled();
  });
  it("blocks deactivated accounts even for on-demand practice", async () => {
    const c = client(false);
    await expect(assertRoleplayAccess(c.db, "owner", "day", true)).rejects.toThrow("isn't active");
  });
  it("retains onboarding and quiz requirements for official training", async () => {
    const locked = client(true);
    await expect(assertRoleplayAccess(locked.db, "owner", "day", false)).rejects.toThrow("Complete onboarding");
    vi.mocked(assertTrainingQuizPassed).mockClear();
    const open = client(true, true);
    await assertRoleplayAccess(open.db, "owner", "day", false);
    expect(assertTrainingQuizPassed).toHaveBeenCalledWith(open.db, "owner", "day", false);
  });
});