import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { toast } from "sonner";
import { QueryWrapper } from "../../support/test-utils";
import OrderDetailPage from "@/app/(app)/admin/orders/[identifier]/page";

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }));

vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get", "post", "put", "delete"], {
    tenantIdKey: true,
  }),
);
vi.mock("sonner", async () =>
  (await import("../../support/test-mocks")).createSonnerMockModule(["error", "success"]),
);
vi.mock("next/navigation", async () =>
  (await import("../../support/test-mocks")).createNavigationMockModule({
    push: pushMock,
    params: { identifier: "42" },
  }),
);

const order = {
  id: 42,
  order_number: "ORD-42",
  status: "confirmed",
  financial_status: "pending",
  fulfillment_status: "unfulfilled",
  payment_method: "cod",
  grand_total: 360000,
  subtotal: 360000,
  shipping_fee: 0,
  tax_amount: 0,
  total_amount: 360000,
  created_at: "2026-12-01T00:00:00Z",
  customer_name: "Nguyễn Văn A",
  customer_phone: "0909000111",
  customer_email: "a@example.com",
  shipping_address: { address: "12 Test", city: "TP.HCM" },
  cod: {
    collected_at: "2026-12-01T08:00:00Z",
    collected_dong: 350000,
    collection_reference: "COURIER-1",
    remitted_at: null,
    remitted_dong: null,
    remittance_reference: null,
    pending_remittance: true,
  },
  allowed_actions: ["record_cod_collection", "record_cod_remittance"],
  items: [{ id: 1, product_name: "Áo", price: 360000, quantity: 1 }],
};

afterEach(cleanup);

describe("order detail page COD evidence", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.get).mockResolvedValue({ data: { data: order } });
  });

  it("opens the shared dialog with the order total and posts collection to its own endpoint", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { data: order } });

    render(<OrderDetailPage />, { wrapper: QueryWrapper });

    await screen.findByText(/ORD-42/);
    fireEvent.click(screen.getByRole("button", { name: "Đã thu tiền từ khách" }));

    const dialog = await screen.findByRole("dialog");
    expect((within(dialog).getByLabelText("Số tiền khách đã trả (VND)") as HTMLInputElement).value).toBe(
      "360.000",
    );
    fireEvent.change(within(dialog).getByLabelText(/Mã\/biên nhận shipper/), {
      target: { value: "COURIER-9" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/admin/orders/42/cod/collection", {
      reference: "COURIER-9",
      amount_dong: 360000,
    });
  });

  it("defaults remittance to the collected amount and posts to the remittance endpoint", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { data: order } });

    render(<OrderDetailPage />, { wrapper: QueryWrapper });

    await screen.findByText(/ORD-42/);
    fireEvent.click(screen.getByRole("button", { name: "Shop đã nhận tiền" }));

    const dialog = await screen.findByRole("dialog");
    expect((within(dialog).getByLabelText("Số tiền shop đã nhận (VND)") as HTMLInputElement).value).toBe(
      "350.000",
    );
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/admin/orders/42/cod/remittance", {
      reference: null,
      amount_dong: 350000,
    });
  });

  it("keeps the dialog and maps a 422 on the amount field", async () => {
    vi.mocked(api.post).mockRejectedValue({
      response: { status: 422, data: { message: "Invalid", errors: { amount_dong: ["Số tiền vượt quá giới hạn."] } } },
    });

    render(<OrderDetailPage />, { wrapper: QueryWrapper });

    await screen.findByText(/ORD-42/);
    fireEvent.click(screen.getByRole("button", { name: "Đã thu tiền từ khách" }));

    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận" }));

    expect(await screen.findByText("Số tiền vượt quá giới hạn.")).toBeTruthy();
    expect(screen.getByRole("dialog")).toBe(dialog);
  });

  it("does not render a fuzzy after-sales search link or standalone return button", async () => {
    vi.mocked(api.get).mockResolvedValue({
      data: {
        data: {
          ...order,
          fulfillment_status: "delivered",
          allowed_actions: ["return_to_inventory"],
        },
      },
    });
    render(<OrderDetailPage />, { wrapper: QueryWrapper });
    await screen.findByText(/ORD-42/);
    expect(
      screen.queryByRole("link", { name: /Đổi trả \/ Hoàn tiền/ }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Trả hàng về kho" })).toBeNull();
    expect(
      screen.queryByRole("button", { name: /Trả hàng về kho/ }),
    ).toBeNull();
  });

  it("returns to the orders list from the header back action", async () => {
    const { container } = render(<OrderDetailPage />, { wrapper: QueryWrapper });
    await screen.findByText(/ORD-42/);

    const backButton = container.querySelector("button");
    expect(backButton).toBeTruthy();
    fireEvent.click(backButton as HTMLButtonElement);

    expect(pushMock).toHaveBeenCalledWith("/admin/orders");
  });

  it("updates the header status badge after confirming the order", async () => {
    let current = { ...order, status: "open", allowed_actions: ["confirm"] };
    vi.mocked(api.get).mockImplementation(async () => ({ data: { data: current } }));
    vi.mocked(api.put).mockImplementation(async () => {
      current = { ...current, status: "confirmed" };
      return { data: { data: current } };
    });

    render(<OrderDetailPage />, { wrapper: QueryWrapper });
    await screen.findByText(/ORD-42/);
    expect(screen.getAllByText("Mới tạo").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "Xác nhận đơn" }));

    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith("/admin/orders/42/status", {
        status: "confirmed",
      }),
    );
    await waitFor(() =>
      expect(screen.getAllByText("Đã xác nhận").length).toBeGreaterThan(0),
    );
  });

  it("keeps the confirmed state and locks conflicting actions while a status update is pending", async () => {
    const pendingUpdate = Promise.withResolvers<{ data: { data: unknown } }>();
    const initial = { ...order, status: "open", allowed_actions: ["confirm", "record_cod_collection"] };
    vi.mocked(api.get).mockImplementation(async () => ({ data: { data: initial } }));
    vi.mocked(api.put).mockReturnValue(pendingUpdate.promise);
    render(<OrderDetailPage />, { wrapper: QueryWrapper });
    await screen.findByText(/ORD-42/);
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận đơn" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Xác nhận đơn" }).hasAttribute("disabled")).toBe(true));
    expect(screen.getByRole("status").textContent).toContain("Đang lưu");
    expect(screen.getByRole("button", { name: "Đã thu tiền từ khách" }).hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận đơn" }));
    expect(screen.getAllByText("Mới tạo").length).toBeGreaterThan(0);
    expect(api.put).toHaveBeenCalledTimes(1);
    pendingUpdate.resolve({ data: { data: { status: "confirmed", allowed_actions: ["record_cod_remittance"] } } });
    await waitFor(() => expect(screen.getAllByText("Đã xác nhận").length).toBeGreaterThan(0));
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("button", { name: "Xác nhận đơn" })).toBeNull();
    expect(screen.getByRole("button", { name: "Shop đã nhận tiền" })).toBeTruthy();
    expect(screen.getAllByText("Nguyễn Văn A").length).toBeGreaterThan(0);
    expect(vi.mocked(api.get).mock.calls.filter(([url]) => url === "/admin/orders/42")).toHaveLength(1);
  });

  it("hides the stale money action and asks to reopen when already_collected resync returns no data", async () => {
    let detailCalls = 0;
    vi.mocked(api.get).mockImplementation(async () => {
      detailCalls += 1;
      if (detailCalls === 1) return { data: { data: order } };
      return { data: { data: null } };
    });
    vi.mocked(api.post).mockRejectedValue({ response: { status: 422, data: { code: "already_collected", message: "Đơn này đã được ghi nhận khách đã trả tiền." } } });
    render(<OrderDetailPage />, { wrapper: QueryWrapper });
    await screen.findByText(/ORD-42/);
    fireEvent.click(screen.getByRole("button", { name: "Đã thu tiền từ khách" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(screen.queryByRole("button", { name: "Đã thu tiền từ khách" })).toBeNull());
    expect(screen.getByRole("button", { name: "Shop đã nhận tiền" })).toBeTruthy();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(detailCalls).toBe(2);
    const errorCall = vi.mocked(toast.error).mock.calls.at(-1)?.[0];
    expect(errorCall).toContain("Vui lòng mở lại đơn hàng");
    expect(errorCall).not.toContain("Đã đồng bộ");
  });

  it("resyncs via GET before unlocking after a lost status response without retrying", async () => {
    const initial = { ...order, status: "open", allowed_actions: ["confirm", "record_cod_collection"] };
    const fresh = { ...order, status: "confirmed", allowed_actions: ["record_cod_remittance"] };
    const resync = Promise.withResolvers<{ data: { data: unknown } }>();
    let detailCalls = 0;
    vi.mocked(api.get).mockImplementation(async () => {
      detailCalls += 1;
      return detailCalls === 1 ? { data: { data: initial } } : resync.promise;
    });
    vi.mocked(api.put).mockRejectedValue(new Error("Network Error"));
    render(<OrderDetailPage />, { wrapper: QueryWrapper });
    await screen.findByText(/ORD-42/);
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận đơn" }));
    await waitFor(() => expect(detailCalls).toBe(2));
    expect(screen.getByRole("status").textContent).toContain("Đang lưu");
    expect(screen.getByRole("button", { name: "Đã thu tiền từ khách" }).hasAttribute("disabled")).toBe(true);
    expect(api.put).toHaveBeenCalledTimes(1);
    resync.resolve({ data: { data: fresh } });
    await waitFor(() => expect(screen.getAllByText("Đã xác nhận").length).toBeGreaterThan(0));
    expect(screen.queryByRole("button", { name: "Xác nhận đơn" })).toBeNull();
    expect(screen.getByRole("button", { name: "Shop đã nhận tiền" })).toBeTruthy();
    expect(api.put).toHaveBeenCalledTimes(1);
  });

  it("resyncs full detail on successful paid cancellation with a lean status response", async () => {
    const initial = { ...order, financial_status: "paid", payment_method: "banking", cod: null,
      allowed_actions: ["cancel"], merchant_cancellation: { allowed: true, refund_dong: 360000 }, refunds: [] };
    const fresh = { ...initial, status: "cancelled", allowed_actions: [],
      refunds: [{ id: 8, amount_dong: 360000, status: "pending", is_cancellation_refund: true }] };
    let detailCalls = 0;
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/orders/42") return { data: { data: ++detailCalls === 1 ? initial : fresh } };
      return { data: { data: [] } };
    });
    vi.mocked(api.put).mockResolvedValue({ data: { data: { status: "cancelled", allowed_actions: [] } } });
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    try {
      render(<OrderDetailPage />, { wrapper: QueryWrapper });
      fireEvent.click(await screen.findByRole("button", { name: /& l.p ho.n ti.n/i }));
      await waitFor(() => expect(detailCalls).toBe(2));
      expect(api.put).toHaveBeenCalledWith("/admin/orders/42/status", { status: "cancelled" });
      expect(api.put).toHaveBeenCalledTimes(1);
      await waitFor(() => expect(screen.queryByRole("button", { name: /& l.p ho.n ti.n/i })).toBeNull());
    } finally {
      confirm.mockRestore();
    }
  });

});
