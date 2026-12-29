import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import RefundActionDialog from "@/components/admin/RefundActionDialog";

vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["post"]),
);
vi.mock("sonner", async () =>
  (await import("../../support/test-mocks")).createSonnerMockModule(["success", "error"]),
);

const refund = {
  id: 3,
  order_id: 11,
  order_number: "ORD-11",
  amount_dong: 100000,
  status: "pending",
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.mocked(api.post).mockReset();
});

beforeEach(() => {
  vi.mocked(api.post).mockReset();
});

describe("RefundActionDialog", () => {
  it("closes from cancel and Escape without posting", () => {
    const onClose = vi.fn();
    const onSuccess = vi.fn();

    render(
      <RefundActionDialog
        tenantId="shop-a"
        kind="reject"
        refund={refund}
        onClose={onClose}
        onSuccess={onSuccess}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: "Hủy" }));
    expect(onClose).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(api.post).not.toHaveBeenCalled();
    expect(onSuccess).not.toHaveBeenCalled();
  });

  it("submits the confirm payload once on double click and blocks Escape while pending", async () => {
    let resolvePost: ((value: unknown) => void) | undefined;
    vi.mocked(api.post).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvePost = resolve;
        }) as never,
    );
    const onClose = vi.fn();
    const onSuccess = vi.fn().mockResolvedValue(undefined);

    render(
      <RefundActionDialog
        tenantId="shop-a"
        kind="confirm"
        refund={refund}
        onClose={onClose}
        onSuccess={onSuccess}
      />,
    );

    fireEvent.change(screen.getByLabelText("Mã chứng từ hoàn tiền"), {
      target: { value: "BANK-1" },
    });
    fireEvent.change(screen.getByLabelText("Ghi chú chứng từ"), {
      target: { value: "Đã hoàn tiền" },
    });

    const submit = screen.getByRole("button", { name: "Xác nhận đã hoàn" });
    fireEvent.click(submit);
    fireEvent.click(submit);

    expect(api.post).toHaveBeenCalledTimes(1);
    expect(api.post).toHaveBeenCalledWith("/admin/refunds/3/confirm", {
      reference: "BANK-1",
      proof_note: "Đã hoàn tiền",
    }, { headers: { "X-Tenant-Id": "shop-a" } });
    expect((submit as HTMLButtonElement).disabled).toBe(true);

    fireEvent.keyDown(window, { key: "Escape" });
    expect(onClose).not.toHaveBeenCalled();

    resolvePost?.({
      data: { message: "Đã xác nhận hoàn tiền." },
    });
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  it("keeps the dialog open and shows the mapped server error", async () => {
    vi.mocked(api.post).mockRejectedValue({
      response: {
        status: 422,
        data: {
          message: "Dữ liệu không hợp lệ.",
          errors: { reason: ["Lý do bị từ chối."] },
        },
      },
    } as never);
    const onClose = vi.fn();

    render(
      <RefundActionDialog
        tenantId="shop-a"
        kind="reject"
        refund={refund}
        onClose={onClose}
        onSuccess={vi.fn()}
      />,
    );

    fireEvent.change(screen.getByLabelText("Lý do từ chối"), {
      target: { value: "Không đủ chứng từ" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Từ chối" }));

    expect(await screen.findByText("Lý do bị từ chối.")).toBeTruthy();
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(onClose).not.toHaveBeenCalled();
  });
});
