import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { toast } from "sonner";
import SubscriptionActionDialog from "@/features/superadmin/subscriptions/SubscriptionActionDialog";
import type { RenewPreview, SubscriptionRow } from "@/features/superadmin/subscriptions/types";
import { QueryWrapper } from "../../../support/test-utils";

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

const subscription: SubscriptionRow = {
  id: 7,
  status: "active",
  starts_at: "2026-12-01",
  expires_at: "2026-12-31",
  tenant: { id: "shop-a", name: "Shop A" },
  plan: { id: 1, name: "Basic" },
};

const preview: RenewPreview = {
  billing_start: "2027-01-01",
  billing_end: "2027-01-31",
  amount: "199000",
  preview_token: "prev-1",
  invoices: [
    { id: 21, invoice_number: "INV-021", amount: "120000", billing_start: "2026-12-01", billing_end: "2026-12-31" },
    { id: 22, invoice_number: "INV-022", amount: "79000", billing_start: "2027-01-01", billing_end: "2027-01-31" },
    { id: 23, invoice_number: "INV-023", amount: "50000", billing_start: "2027-02-01", billing_end: "2027-02-28" },
  ],
};

const refreshedPreview: RenewPreview = {
  ...preview,
  amount: "299000",
  preview_token: "prev-2",
  invoices: [preview.invoices[1]],
};

const emptyPreview: RenewPreview = {
  ...preview,
  amount: "99000",
  preview_token: "prev-empty",
  invoices: [],
};

const renderDialog = (
  type: "renew" | "cancel" | "expire" = "renew",
  onDone = vi.fn(),
  onClose = vi.fn(),
) =>
  render(
    <SubscriptionActionDialog
      type={type}
      subscription={subscription}
      onClose={onClose}
      onDone={onDone}
    />,
    { wrapper: QueryWrapper },
  );

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(api.post).mockResolvedValue({ data: { data: {} } });
  vi.mocked(api.get).mockResolvedValue({ data: { data: preview } } as never);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
describe("superadmin subscription renewal preview dialog", () => {
  it("loads the preview with GET only, disables submit until loaded, and lists all affected invoices", async () => {
    let resolveGet: (value: unknown) => void = () => {};
    vi.mocked(api.get).mockReturnValue(
      new Promise((resolve) => {
        resolveGet = resolve;
      }) as never,
    );
    const onDone = vi.fn();
    renderDialog("renew", onDone);

    expect(api.get).toHaveBeenCalledWith("/superadmin/subscriptions/7/renew-preview");
    expect(api.post).not.toHaveBeenCalled();
    expect(screen.getByText(/Đang tải bản xem trước gia hạn/)).toBeTruthy();
    const pendingSubmit = screen.getByRole("button", { name: "Gia hạn" }) as HTMLButtonElement;
    expect(pendingSubmit.disabled).toBe(true);

    resolveGet({ data: { data: preview } });
    await screen.findByText("INV-021");

    const summary = screen.getByRole("region", { name: "Tóm tắt bản xem trước gia hạn" });
    expect(within(summary).getByText("01/01/2027 – 31/01/2027")).toBeTruthy();
    expect(within(summary).getByText(/199\.000/)).toBeTruthy();
    expect(within(summary).getByText("3 hóa đơn")).toBeTruthy();

    const list = screen.getByRole("region", { name: "Danh sách hóa đơn chờ thanh toán sẽ bị hủy" });
    expect(list.className).toContain("overflow-y-auto");
    expect(list.className).toContain("max-h-");
    expect(within(list).getByText("INV-021")).toBeTruthy();
    expect(within(list).getByText("INV-022")).toBeTruthy();
    expect(within(list).getByText("INV-023")).toBeTruthy();
    expect(within(list).getByText("01/12/2026 – 31/12/2026")).toBeTruthy();
    expect(within(list).getByText(/120\.000/)).toBeTruthy();
    expect(screen.getByText("Cảnh báo hủy hóa đơn chờ thanh toán")).toBeTruthy();
    expect(screen.getByText(/không thể hoàn tác/)).toBeTruthy();
    expect((screen.getByRole("button", { name: "Gia hạn" }) as HTMLButtonElement).disabled).toBe(false);
    expect(api.post).not.toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
  });
  it("shows the empty state, confirms once, and sends preview_token with an idempotency key", async () => {
    let resolvePost: (value: unknown) => void = () => {};
    vi.mocked(api.get).mockResolvedValue({ data: { data: emptyPreview } } as never);
    vi.mocked(api.post).mockReturnValue(
      new Promise((resolve) => {
        resolvePost = resolve;
      }) as never,
    );
    const onDone = vi.fn();
    renderDialog("renew", onDone);

    await screen.findByText("Không có hóa đơn chờ thanh toán nào bị ảnh hưởng.");
    expect(screen.queryByText("Cảnh báo hủy hóa đơn chờ thanh toán")).toBeNull();

    const submit = screen.getByRole("button", { name: "Gia hạn" }) as HTMLButtonElement;
    fireEvent.click(submit);
    fireEvent.click(submit);

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/superadmin/subscriptions/7/renew", {
      idempotency_key: expect.stringMatching(/^renew-/),
      preview_token: "prev-empty",
    });
    expect(submit.disabled).toBe(true);

    resolvePost({ data: { data: {} } });
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    expect(toast.success).toHaveBeenCalledWith("Đã gia hạn đăng ký.");
  });
  it("reuses the same idempotency key when retrying the same preview", async () => {
    vi.mocked(api.post)
      .mockRejectedValueOnce({ response: { status: 500, data: { message: "Lỗi máy chủ." } } })
      .mockResolvedValueOnce({ data: { data: {} } });
    const onDone = vi.fn();
    renderDialog("renew", onDone);

    await screen.findByText("INV-021");
    fireEvent.click(screen.getByRole("button", { name: "Gia hạn" }));
    expect(await screen.findByText("Lỗi máy chủ.")).toBeTruthy();
    const retrySubmit = screen.getByRole("button", { name: "Gia hạn" }) as HTMLButtonElement;
    await waitFor(() => expect(retrySubmit.disabled).toBe(false));

    const calls = vi.mocked(api.post).mock.calls;
    const firstPayload = calls[0][1] as { idempotency_key: string; preview_token: string };
    expect(firstPayload.preview_token).toBe("prev-1");

    fireEvent.click(retrySubmit);
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    const secondPayload = calls[1][1] as { idempotency_key: string; preview_token: string };
    expect(secondPayload.idempotency_key).toBe(firstPayload.idempotency_key);
    expect(secondPayload.preview_token).toBe("prev-1");
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
  });
  it("refreshes the preview on 409 and requires a new confirmation with a new key", async () => {
    let getCount = 0;
    vi.mocked(api.get).mockImplementation(() => {
      getCount += 1;
      return Promise.resolve({
        data: { data: getCount === 1 ? preview : refreshedPreview },
      } as never);
    });
    vi.mocked(api.post)
      .mockRejectedValueOnce({
        response: { status: 409, data: { message: "Bản xem trước đã hết hạn." } },
      })
      .mockResolvedValueOnce({ data: { data: {} } });
    const onDone = vi.fn();
    renderDialog("renew", onDone);

    await screen.findByText("INV-021");
    fireEvent.click(screen.getByRole("button", { name: "Gia hạn" }));
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
    const submit = screen.getByRole("button", { name: "Gia hạn" }) as HTMLButtonElement;
    await waitFor(() => expect(submit.disabled).toBe(false));
    expect(screen.getByText("Bản xem trước đã thay đổi")).toBeTruthy();
    expect(screen.queryByText("INV-021")).toBeNull();
    expect(screen.getByText("INV-022")).toBeTruthy();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(onDone).not.toHaveBeenCalled();

    const calls = vi.mocked(api.post).mock.calls;
    const firstPayload = calls[0][1] as { idempotency_key: string; preview_token: string };
    expect(firstPayload.preview_token).toBe("prev-1");

    fireEvent.click(submit);
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    const secondPayload = calls[1][1] as { idempotency_key: string; preview_token: string };
    expect(secondPayload.preview_token).toBe("prev-2");
    expect(secondPayload.idempotency_key).not.toBe(firstPayload.idempotency_key);
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
  });
  it("shows preview load errors with retry and keeps submit disabled until it succeeds", async () => {
    vi.mocked(api.get)
      .mockRejectedValueOnce({
        response: { status: 500, data: { message: "Không tải được bản xem trước." } },
      })
      .mockResolvedValueOnce({ data: { data: preview } } as never);
    renderDialog();

    expect(await screen.findByText("Không tải được bản xem trước.")).toBeTruthy();
    expect(screen.getByText("Không tải được bản xem trước gia hạn")).toBeTruthy();
    const submit = screen.getByRole("button", { name: "Gia hạn" }) as HTMLButtonElement;
    expect(submit.disabled).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    await screen.findByText("INV-021");
    expect(api.get).toHaveBeenCalledTimes(2);
    expect(submit.disabled).toBe(false);
  });
  it("keeps cancel and expire unchanged and never fetches the renewal preview", async () => {
    const onDone = vi.fn();
    const cancelView = renderDialog("cancel", onDone);
    expect(api.get).not.toHaveBeenCalled();

    fireEvent.change(screen.getByPlaceholderText("Lý do hủy (bắt buộc)"), {
      target: { value: "Không dùng nữa" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Hủy đăng ký" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/superadmin/subscriptions/7/cancel", {
        reason: "Không dùng nữa",
      }),
    );
    await waitFor(() => expect(onDone).toHaveBeenCalledTimes(1));
    cancelView.unmount();

    vi.mocked(api.post).mockClear();
    vi.mocked(api.get).mockClear();
    renderDialog("expire", vi.fn());
    expect(api.get).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Cho hết hạn" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    const [url, body] = vi.mocked(api.post).mock.calls[0];
    expect(url).toBe("/superadmin/subscriptions/7/expire");
    expect((body as { reason?: string }).reason).toBeUndefined();
  });
});