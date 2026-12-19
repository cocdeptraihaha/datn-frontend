import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import TransferOwnerDialog from "@/features/superadmin/tenants/detail/TransferOwnerDialog";

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

describe("TransferOwnerDialog", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("requires a preview before confirming and posts confirm=true after preview", async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: {
        data: {
          current_owner: { email: "old@example.com", role_after: "staff" },
          new_owner: { email: "new@example.com", role_before: "none", role_after: "owner" },
          confirmation: { target_email: "new@example.com" },
          warnings: ["Chủ cũ sẽ mất quyền owner"],
        },
      },
    });
    vi.mocked(api.post).mockResolvedValue({ data: { data: {} } });
    const onDone = vi.fn();

    render(
      <TransferOwnerDialog tenantId="shop-a" displayName="Shop A" onClose={vi.fn()} onDone={onDone} />,
    );

    const confirmButton = screen.getByRole("button", { name: "Xác nhận chuyển chủ" }) as HTMLButtonElement;
    expect(confirmButton.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText(/ID tài khoản chủ sở hữu mới/), { target: { value: "25" } });
    fireEvent.click(screen.getByRole("button", { name: "Xem trước tác động" }));

    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith("/superadmin/tenants/shop-a/transfer-owner/preview", {
        params: { target_user_id: 25 },
      }),
    );
    await waitFor(() =>
      expect((screen.getByLabelText(/Email xác nhận chủ sở hữu mới/) as HTMLInputElement).value).toBe(
        "new@example.com",
      ),
    );
    expect(confirmButton.disabled).toBe(false);

    fireEvent.change(screen.getByLabelText(/Lý do chuyển/), { target: { value: "Đổi chủ hợp đồng" } });
    fireEvent.click(confirmButton);

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/superadmin/tenants/shop-a/transfer-owner", {
      target_user_id: 25,
      target_email: "new@example.com",
      reason: "Đổi chủ hợp đồng",
      confirm: true,
    });
    expect(onDone).toHaveBeenCalledTimes(1);
  });
});
