import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import CreateSupportSessionDialog from "@/features/superadmin/support-access/CreateSupportSessionDialog";
import EndSupportSessionDialog from "@/features/superadmin/support-access/EndSupportSessionDialog";

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

const tenants = [{ id: "shop-a", store_name: "Shop A" }];

describe("support access dialogs", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("validates a support session before posting and always requests read-only mode", async () => {
    const onStarted = vi.fn();
    vi.mocked(api.post).mockResolvedValue({ data: { data: { id: 9, tenant_id: "shop-a" } } });

    render(
      <CreateSupportSessionDialog
        tenantId=""
        onTenantChange={vi.fn()}
        tenants={tenants}
        tenantsLoading={false}
        tenantsError={null}
        tenantsFetching={false}
        onRetryTenants={vi.fn()}
        onClose={vi.fn()}
        onStarted={onStarted}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu hỗ trợ" }));
    expect(await screen.findByText("Vui lòng chọn đúng một cửa hàng.")).toBeTruthy();
    expect(await screen.findByText("Vui lòng nhập lý do truy cập hỗ trợ.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
    cleanup();

    render(
      <CreateSupportSessionDialog
        tenantId="shop-a"
        onTenantChange={vi.fn()}
        tenants={tenants}
        tenantsLoading={false}
        tenantsError={null}
        tenantsFetching={false}
        onRetryTenants={vi.fn()}
        onClose={vi.fn()}
        onStarted={onStarted}
      />,
    );
    fireEvent.change(screen.getByLabelText(/Lý do/), { target: { value: "Kiểm tra đơn" } });
    fireEvent.click(screen.getByRole("button", { name: "Bắt đầu hỗ trợ" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/superadmin/support-access", {
      tenant_id: "shop-a",
      reason: "Kiểm tra đơn",
      duration_minutes: 30,
      read_only: true,
    });
    expect(onStarted).toHaveBeenCalledWith({ id: 9, tenant_id: "shop-a" });
  });

  it("ends a session only after confirmation and does not post on cancel", async () => {
    const onClose = vi.fn();
    const { unmount } = render(
      <EndSupportSessionDialog session={{ id: 3, tenant_id: "shop-a" }} onClose={onClose} onDone={vi.fn()} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Hủy" }));
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(api.post).not.toHaveBeenCalled();
    unmount();

    vi.mocked(api.post).mockResolvedValue({ data: { data: {} } });
    const onDone = vi.fn();
    render(
      <EndSupportSessionDialog session={{ id: 3, tenant_id: "shop-a" }} onClose={vi.fn()} onDone={onDone} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Kết thúc phiên" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledWith("/superadmin/support-access/3/end"));
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
