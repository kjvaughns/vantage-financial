import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  readSheet: vi.fn(),
  locateRow: vi.fn(),
  writeAccountStatus: vi.fn(),
  writeRequestStatus: vi.fn(),
  sendRawEmail: vi.fn(),
}));

vi.mock("./sheets.server", () => ({
  readSheet: mocks.readSheet,
  locateRow: mocks.locateRow,
  writeAccountStatus: mocks.writeAccountStatus,
  writeRequestStatus: mocks.writeRequestStatus,
}));
vi.mock("@/lib/email-templates/send-email", () => ({ sendRawEmail: mocks.sendRawEmail }));

import { applyAccountAction } from "./account.server";

function adminWith(request: Record<string, unknown>) {
  const maybeSingle = vi.fn().mockResolvedValue({ data: request, error: null });
  const selectEq = vi.fn().mockReturnValue({ maybeSingle });
  const select = vi.fn().mockReturnValue({ eq: selectEq });
  const updateEq = vi.fn().mockResolvedValue({ error: null });
  const update = vi.fn().mockReturnValue({ eq: updateEq });
  const from = vi.fn((table: string) => table === "dialer_requests"
    ? { select, update }
    : { select: vi.fn().mockReturnValue({ eq: vi.fn().mockReturnValue({ maybeSingle: vi.fn().mockResolvedValue({ data: null }) }) }) });
  return { admin: { from }, update, updateEq };
}

describe("dialer account action requests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.readSheet.mockResolvedValue([]);
    mocks.locateRow.mockReturnValue({ row: 17, username: "O.Younus" });
    mocks.writeAccountStatus.mockResolvedValue(undefined);
    mocks.writeRequestStatus.mockResolvedValue(undefined);
    mocks.sendRawEmail.mockResolvedValue(undefined);
  });

  it.each([
    ["resume", "Active"],
    ["pause", "Pause"],
    ["terminate", "Delete"],
  ] as const)("starts a fresh Sheet request for %s instead of retaining an old Done status", async (action, label) => {
    const db = adminWith({
      id: "request-1", user_id: "user-1", agent_name: "Omar Younus", sheet_row: 17,
      dialer_username: "O.Younus", request_status: "done", status: "paused", lead_types: ["FEX"], states: ["TX"],
    });

    await applyAccountAction(db.admin, "user-1", action);

    expect(mocks.writeAccountStatus).toHaveBeenCalledWith(17, label);
    expect(mocks.writeRequestStatus).toHaveBeenCalledWith(17, "Request");
    expect(db.update).toHaveBeenCalledWith(expect.objectContaining({
      account_action: action,
      request_status: "requested",
      changed_at: expect.any(String),
    }));
  });
});
