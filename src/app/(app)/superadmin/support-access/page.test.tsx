import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper, createSuperAdminAccess } from "@/test-utils";
import { SuperAdminAccessProvider } from "@/components/superadmin/SuperAdminAccess";
import SuperAdminSupportAccessPage from "./page";

vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  getRootDomain: () => "localhost",
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams("tenant_id=shop-a"),
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

afterEach(cleanup);

describe("SuperAdminSupportAccessPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/superadmin/tenants") {
        return {
          data: {
            data: [
              {
                id: "shop-a",
                store_name: "Shop A",
                domains: [{ domain: "shop-a.localhost" }],
              },
            ],
          },
        };
      }
      if (url === "/superadmin/support-access") {
        return { data: { data: [], meta: { current_page: 1, last_page: 1, per_page: 20, total: 0 } } };
      }
      throw new Error(`Unexpected ${url}`);
    });
  });

  it("prefills the tenant from the URL and posts a read-only, time-limited session", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { data: {} } });

    render(
      <SuperAdminAccessProvider initialAccess={createSuperAdminAccess()}>
        <SuperAdminSupportAccessPage />
      </SuperAdminAccessProvider>,
      { wrapper: QueryWrapper },
    );

    expect(await screen.findByText(/Đang chọn sẵn cửa hàng/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Bắt đầu hỗ trợ/ }));
    const dialog = await screen.findByRole("dialog");

    expect((within(dialog).getByLabelText(/Cửa hàng/) as HTMLSelectElement).value).toBe("shop-a");
    expect((within(dialog).getByLabelText(/Chế độ/) as HTMLInputElement).value).toBe("Chỉ đọc (mặc định)");

    fireEvent.change(within(dialog).getByLabelText(/Lý do/), {
      target: { value: "Hỗ trợ kiểm tra đơn #123 theo yêu cầu merchant" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Bắt đầu hỗ trợ" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/superadmin/support-access", {
      tenant_id: "shop-a",
      reason: "Hỗ trợ kiểm tra đơn #123 theo yêu cầu merchant",
      duration_minutes: 30,
      read_only: true,
    });
  });
});
