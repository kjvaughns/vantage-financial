import { describe, expect, it } from "vitest";
import { computeTrack, type TrainingDay } from "./training.functions";

const day = (id: string, position: number, is_release = false) =>
  ({ id, slug: id, title: id, day_label: id, position, video_url: null, objective: null, prompt: null, instructions: null, checklist: [], is_release, is_published: true }) as TrainingDay;
const days = [day("mon", 1), day("tue", 2), day("wed", 3), day("thu", 4), day("rel", 5, true)];

describe("release track unlocking", () => {
  it("keeps every day locked until training is unlocked", () => {
    expect(computeTrack(days, [], [], false).map((e) => e.state)).toEqual(["locked", "locked", "locked", "locked", "locked"]);
  });
  it("opens only Monday once training is unlocked", () => {
    expect(computeTrack(days, [], [], true).map((e) => e.state)).toEqual(["open", "open", "open", "open", "open"]);
  });
  it("opens the next day only after the previous is approved", () => {
    const p = [{ day_id: "mon", approved_at: "2026-01-01" }];
    expect(computeTrack(days, p, [], true).map((e) => e.state).slice(0, 3)).toEqual(["approved", "open", "open"]);
  });
  it("opens the release call anytime once training unlocks, with every day open", () => {
    const e = computeTrack(days, [{ day_id: "rel", approved_at: null }], [], true);
    expect(e[4].state).toBe("open");
    expect(e[1].state).toBe("open");
  });
  it("closes only the release call after a failed release", () => {
    const e = computeTrack(days, [], [], true, true);
    expect(e[4]!.state).toBe("locked");
    expect(e[0]!.state).toBe("open");
  });
});

describe("replacing submitted homework", () => {
  const sub = (id: string, status: string, created_at: string) => ({ id, day_id: "mon", status, created_at }) as any;
  it("uses the newest non-replaced submission as the day's current one", () => {
    const e = computeTrack(days, [], [sub("new", "submitted", "2026-01-02"), sub("old", "replaced", "2026-01-03")], true);
    expect(e[0]!.state).toBe("submitted");
    expect(e[0]!.latest?.id).toBe("new");
  });
  it("treats a day whose only submission was replaced as open", () => {
    expect(computeTrack(days, [], [sub("old", "replaced", "2026-01-01")], true)[0]!.state).toBe("open");
  });
  it("retains both waiting versions and stays submitted when one is sent back", () => {
    const waiting = computeTrack(days, [], [sub("one", "submitted", "2026-01-01"), sub("two", "submitted", "2026-01-02")], true)[0];
    expect(waiting?.pending.map((s) => s.id)).toEqual(["two", "one"]);
    const returned = computeTrack(days, [], [sub("one", "submitted", "2026-01-01"), sub("two", "redo", "2026-01-02")], true)[0];
    expect(returned?.state).toBe("submitted");
    expect(returned?.pending.map((s) => s.id)).toEqual(["one"]);
  });
});
