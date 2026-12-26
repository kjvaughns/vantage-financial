import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { calendarInterviews } from "./interview-calendar.server";
function client(pages: Array<{ data: unknown[] | null; error: unknown }>) {
  const q = { select: vi.fn(), not: vi.fn(), gte: vi.fn(), lte: vi.fn(), order: vi.fn(), eq: vi.fn(), range: vi.fn() };
  for (const fn of [q.select, q.not, q.gte, q.lte, q.order, q.eq]) fn.mockReturnValue(q);
  for (const page of pages) q.range.mockResolvedValueOnce(page);
  return { q, sb: { from: vi.fn().mockReturnValue(q) } as unknown as SupabaseClient<Database> };
}
describe("calendar interview query", () => {
  it("filters and orders using the effective interview time, never the booking-created timestamp", async () => {
    const { sb, q } = client([{ data: [{ id: "a", interview_at: "2026-12-29T19:00:00Z" }], error: null }, { data: [], error: null }]);
    expect(await calendarInterviews(sb, "from", "to", "mine", "actor")).toHaveLength(1);
    expect(q.select).toHaveBeenCalledWith("id, first_name, last_name, interview_at:applicant_interview_at, assigned_recruiter_id, interview_booking_confirmed_at, interview_same_day_confirmed_at");
    expect(q.gte).toHaveBeenCalledWith("applicant_interview_at", "from");
    expect(q.lte).toHaveBeenCalledWith("applicant_interview_at", "to");
    expect(q.order).toHaveBeenCalledWith("id");
    expect(q.eq).toHaveBeenCalledWith("assigned_recruiter_id", "actor");
  });
  it("keeps All caller-scoped and does not force Mine's assignment filter", async () => {
    const { sb, q } = client([{ data: [], error: null }]);
    await calendarInterviews(sb, "from", "to", "all", "actor");
    expect(q.eq).not.toHaveBeenCalled();
  });
  it("continues past a short server page rather than silently dropping appointments", async () => {
    const { sb, q } = client([{ data: [{ id: "a" }], error: null }, { data: [{ id: "b" }], error: null }, { data: [], error: null }]);
    expect(await calendarInterviews(sb, "from", "to", "all", "actor")).toEqual([{ id: "a" }, { id: "b" }]);
    expect(q.range).toHaveBeenNthCalledWith(2, 1, 500);
  });
  it("surfaces read errors instead of an empty calendar", async () => {
    const { sb } = client([{ data: null, error: { message: "denied" } }]);
    await expect(calendarInterviews(sb, "from", "to", "mine", "actor")).rejects.toThrow("Could not load");
  });
});
