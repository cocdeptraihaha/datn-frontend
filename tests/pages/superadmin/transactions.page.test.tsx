import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper, createSuperAdminAccess } from "../../support/test-utils";
import { SuperAdminAccessProvider } from "@/components/superadmin/SuperAdminAccess";
import SuperAdminTransactionsPage from "@/app/(app)/superadmin/transactions/page";

vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

afterEach(cleanup);

describe("SuperAdminTransactionsPage missing API handling", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.get).mockRejectedValue({ response: { status: 404, data: { message: "Not found" } } });
  });

  it("explains explicitly when the transactions endpoint is not implemented yet", async () => {
    render(
      <SuperAdminAccessProvider initialAccess={createSuperAdminAccess()}>
        <SuperAdminTransactionsPage />
      </SuperAdminAccessProvider>,
      { wrapper: QueryWrapper },
    );

    expect(await screen.findByText("API chưa sẵn sàng")).toBeTruthy();
    expect(screen.getAllByText(/Backend chưa triển khai endpoint này/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/không hiển thị dữ liệu giả/).length).toBeGreaterThan(0);
  });
});
