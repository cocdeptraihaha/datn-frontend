import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import AdminAnnouncementsPage from "@/app/(app)/admin/announcements/page";

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn() },
}));

vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => ({ tenantId: "store-a" }),
}));

vi.mock("@/lib/auth-queries", () => ({
  useAuthMeQuery: () => ({ data: { data: { id: 1 } } }),
}));

afterEach(cleanup);

describe("AdminAnnouncementsPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.get).mockResolvedValue({
      data: {
        data: [
          {
            id: 5,
            title: "Bảo trì hệ thống",
            body: "Hệ thống bảo trì lúc 23:00.",
            channel: "in_app",
            simulated: true,
            published_at: "2026-12-17T08:00:00Z",
            delivered_at: "2026-12-17T08:00:01Z",
          },
        ],
      },
    });
  });

  it("shows announcements published by the platform", async () => {
    render(<AdminAnnouncementsPage />, { wrapper: QueryWrapper });

    expect(await screen.findByText("Bảo trì hệ thống")).toBeTruthy();
    expect(screen.getByText("Hệ thống bảo trì lúc 23:00.")).toBeTruthy();
    expect(screen.getByText(/Kênh mô phỏng/)).toBeTruthy();
  });
});
