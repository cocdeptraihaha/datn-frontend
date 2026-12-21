import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { toast } from "sonner";
import { QueryWrapper } from "../../support/test-utils";
import OrderDetailPage from "@/app/(app)/admin/orders/[identifier]/page";

const compressImageForUpload = vi.hoisted(() =>
  vi.fn(async () => new File(["compressed"], "compressed.webp", { type: "image/webp" })),
);
const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }));
vi.mock("@/lib/image-compression", () => ({ compressImageForUpload }));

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

const returnOrder = {
  ...order,
  fulfillment_status: "delivered",
  allowed_actions: ["return_to_inventory"],
  items: [
    { id: 1, variant_id: 11, product_name: "Áo", variant_title: "Đỏ / M", quantity: 3, returnable_quantity: 2, price: 360000 },
    { id: 2, variant_id: 12, product_name: "Quần", variant_title: "Xanh / L", sku: "Q-XL", quantity: 2, returnable_quantity: 1, price: 120000 },
  ],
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

  it("uploads original evidence and posts selected return items with an idempotency key", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: returnOrder } });
    vi.mocked(api.post).mockImplementation(async (url: string) => {
      if (url === "/admin/media") return { data: { data: { id: 55 } } };
      return { data: { data: { id: 77 } } };
    });
    vi.stubGlobal("URL", { ...URL, createObjectURL: vi.fn(() => "blob:evidence"), revokeObjectURL: vi.fn() });
    try {
      const { container } = render(<OrderDetailPage />, { wrapper: QueryWrapper });
      await screen.findByText(/ORD-42/);
      fireEvent.click(screen.getByRole("button", { name: "Trả hàng về kho" }));
      const original = new File([new Uint8Array(1024 * 1024 + 1)], "evidence.png", { type: "image/png" });
      const input = container.querySelector('input[type="file"]') as HTMLInputElement;
      Object.defineProperty(input, "files", { configurable: true, value: [original] });
      fireEvent.change(input);
      fireEvent.change(screen.getByLabelText("Số lượng trả Áo"), { target: { value: "1" } });
      fireEvent.change(screen.getByLabelText("Lý do trả hàng"), { target: { value: "Khách đổi size" } });
      fireEvent.click(screen.getByRole("button", { name: "Xác nhận trả về kho" }));
      await waitFor(() => expect(api.post).toHaveBeenCalledWith("/admin/media", expect.any(FormData), { headers: { "Content-Type": "multipart/form-data" } }));
      const formData = vi.mocked(api.post).mock.calls.find(([url]) => url === "/admin/media")?.[1] as FormData;
      expect(formData.get("file")).toBe(original);
      expect(formData.get("alt_text")).toBe("Return ORD-42");
      expect(compressImageForUpload).not.toHaveBeenCalled();
      await waitFor(() => expect(api.post).toHaveBeenCalledWith("/admin/orders/42/returns", {
        reason: "Khách đổi size",
        status: "restocked",
        image_media_ids: [55],
        items: [{ order_item_id: 1, quantity: 1 }],
        idempotency_key: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i),
      }));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("shows sold and remaining caps, defaults to zero, and blocks empty or over-max selections", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: returnOrder } });
    render(<OrderDetailPage />, { wrapper: QueryWrapper });
    await screen.findByText(/ORD-42/);
    const toggle = screen.getByRole("button", { name: "Trả hàng về kho" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(toggle);
    expect(screen.getByText("Đã bán: 3 · Có thể trả: 2")).toBeTruthy();
    expect(screen.getByText("Đã bán: 2 · Có thể trả: 1")).toBeTruthy();
    expect(screen.getByLabelText("Số lượng trả Quần (Q-XL)")).toBeTruthy();
    const submit = screen.getByRole("button", { name: "Xác nhận trả về kho" });
    const input = screen.getByLabelText("Số lượng trả Áo") as HTMLInputElement;
    expect(input.value).toBe("0");
    expect(input.getAttribute("max")).toBe("2");
    expect(submit.hasAttribute("disabled")).toBe(true);
    fireEvent.change(input, { target: { value: "3" } });
    fireEvent.change(screen.getByLabelText("Lý do trả hàng"), { target: { value: "Lỗi" } });
    expect(screen.getByText("Số lượng trả không hợp lệ.")).toBeTruthy();
    expect(submit.hasAttribute("disabled")).toBe(true);
    fireEvent.change(input, { target: { value: "2" } });
    expect(submit.hasAttribute("disabled")).toBe(false);
    expect(api.post).not.toHaveBeenCalled();
  });

  it("does not offer the return action when allowed_actions omits return_to_inventory", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: { ...returnOrder, allowed_actions: ["record_cod_collection"] } } });
    render(<OrderDetailPage />, { wrapper: QueryWrapper });
    await screen.findByText(/ORD-42/);
    expect(screen.queryByRole("button", { name: "Trả hàng về kho" })).toBeNull();
  });

  it("blocks double submit, locks conflicting actions, refreshes remaining and uses a new key next time", async () => {
    let current = { ...returnOrder, allowed_actions: ["return_to_inventory", "record_cod_collection"] };
    vi.mocked(api.get).mockImplementation(async () => ({ data: { data: current } }));
    const pending = Promise.withResolvers<{ data: { data: { id: number } } }>();
    vi.mocked(api.post).mockReturnValueOnce(pending.promise);
    render(<OrderDetailPage />, { wrapper: QueryWrapper });
    await screen.findByText(/ORD-42/);
    fireEvent.click(screen.getByRole("button", { name: "Trả hàng về kho" }));
    fireEvent.change(screen.getByLabelText("Số lượng trả Áo"), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("Lý do trả hàng"), { target: { value: "Lần 1" } });
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận trả về kho" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(screen.getByRole("button", { name: "Xác nhận trả về kho" }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByLabelText("Số lượng trả Áo").hasAttribute("disabled")).toBe(true);
    expect(screen.getByLabelText("Lý do trả hàng").hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("button", { name: /Ảnh minh chứng/ }).hasAttribute("disabled")).toBe(true);
    expect(screen.getByRole("button", { name: "Đã thu tiền từ khách" }).hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận trả về kho" }));
    expect(api.post).toHaveBeenCalledTimes(1);
    current = { ...returnOrder, items: [{ ...returnOrder.items[0], returnable_quantity: 1 }, returnOrder.items[1]] };
    pending.resolve({ data: { data: { id: 77 } } });
    await waitFor(() => expect(screen.getByText("Đã bán: 3 · Có thể trả: 1")).toBeTruthy());
    expect((screen.getByLabelText("Số lượng trả Áo") as HTMLInputElement).value).toBe("0");
    expect((screen.getByLabelText("Lý do trả hàng") as HTMLTextAreaElement).value).toBe("");
    vi.mocked(api.post).mockResolvedValueOnce({ data: { data: { id: 78 } } });
    fireEvent.change(screen.getByLabelText("Số lượng trả Áo"), { target: { value: "1" } });
    fireEvent.change(screen.getByLabelText("Lý do trả hàng"), { target: { value: "Lần 2" } });
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận trả về kho" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(2));
    const first = vi.mocked(api.post).mock.calls[0][1] as { idempotency_key: string };
    const second = vi.mocked(api.post).mock.calls[1][1] as { idempotency_key: string };
    expect(second.idempotency_key).not.toBe(first.idempotency_key);
  });

  it("reuses the same key and payload including uploaded ids after a lost response", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: returnOrder } });
    let returnCalls = 0;
    vi.mocked(api.post).mockImplementation(async (url: string) => {
      if (url === "/admin/media") return { data: { data: { id: 55 } } };
      returnCalls += 1;
      if (returnCalls === 1) throw new Error("Network Error");
      return { data: { data: { id: 77 } } };
    });
    vi.stubGlobal("URL", { ...URL, createObjectURL: vi.fn(() => "blob:evidence"), revokeObjectURL: vi.fn() });
    try {
      const { container } = render(<OrderDetailPage />, { wrapper: QueryWrapper });
      await screen.findByText(/ORD-42/);
      fireEvent.click(screen.getByRole("button", { name: "Trả hàng về kho" }));
      const input = container.querySelector('input[type="file"]') as HTMLInputElement;
      Object.defineProperty(input, "files", { configurable: true, value: [new File(["a"], "evidence.png", { type: "image/png" })] });
      fireEvent.change(input);
      fireEvent.change(screen.getByLabelText("Số lượng trả Áo"), { target: { value: "1" } });
      fireEvent.change(screen.getByLabelText("Lý do trả hàng"), { target: { value: "Mất phản hồi" } });
      const submit = () => fireEvent.click(screen.getByRole("button", { name: "Xác nhận trả về kho" }));
      submit();
      await waitFor(() => expect(returnCalls).toBe(1));
      expect(await screen.findByText(/Bấm gửi lại/)).toBeTruthy();
      const bodies = () => vi.mocked(api.post).mock.calls.filter(([url]) => url === "/admin/orders/42/returns").map(([, body]) => body);
      const firstBody = bodies()[0];
      submit();
      await waitFor(() => expect(returnCalls).toBe(2));
      const returns = bodies();
      expect(returns[1]).toEqual(firstBody);
      expect(returns[1]).toEqual({
        reason: "Mất phản hồi",
        status: "restocked",
        image_media_ids: [55],
        items: [{ order_item_id: 1, quantity: 1 }],
        idempotency_key: expect.any(String),
      });
      expect(vi.mocked(api.post).mock.calls.filter(([url]) => url === "/admin/media")).toHaveLength(1);
      await waitFor(() => expect(toast.success).toHaveBeenCalled());
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("blocks return posting and keeps evidence when media upload returns no id", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: returnOrder } });
    vi.mocked(api.post).mockImplementation(async (url: string) => {
      if (url === "/admin/media") return { data: { data: {} } };
      return { data: { data: { id: 77 } } };
    });
    vi.stubGlobal("URL", { ...URL, createObjectURL: vi.fn(() => "blob:evidence"), revokeObjectURL: vi.fn() });
    try {
      const { container } = render(<OrderDetailPage />, { wrapper: QueryWrapper });
      await screen.findByText(/ORD-42/);
      fireEvent.click(screen.getByRole("button", { name: "Trả hàng về kho" }));
      const input = container.querySelector('input[type="file"]') as HTMLInputElement;
      Object.defineProperty(input, "files", { configurable: true, value: [new File(["a"], "evidence.png", { type: "image/png" })] });
      fireEvent.change(input);
      fireEvent.change(screen.getByLabelText("Số lượng trả Áo"), { target: { value: "1" } });
      fireEvent.change(screen.getByLabelText("Lý do trả hàng"), { target: { value: "Thiếu mã ảnh" } });
      fireEvent.click(screen.getByRole("button", { name: "Xác nhận trả về kho" }));
      expect(await screen.findByRole("alert")).toBeTruthy();
      expect(screen.getByRole("alert").textContent).toContain("Không nhận được mã ảnh minh chứng");
      expect(api.post).toHaveBeenCalledTimes(1);
      expect(api.post).toHaveBeenCalledWith("/admin/media", expect.any(FormData), { headers: { "Content-Type": "multipart/form-data" } });
      expect(screen.getByAltText("Ảnh minh chứng 1")).toBeTruthy();
    } finally {
      vi.unstubAllGlobals();
    }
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
    expect(screen.getAllByText("Open").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("button", { name: "Confirm Order" }));

    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith("/admin/orders/42/status", {
        status: "confirmed",
      }),
    );
    await waitFor(() =>
      expect(screen.getAllByText("Confirmed").length).toBeGreaterThan(0),
    );
  });

  it("keeps the confirmed state and locks conflicting actions while a status update is pending", async () => {
    const pendingUpdate = Promise.withResolvers<{ data: { data: unknown } }>();
    const initial = { ...order, status: "open", allowed_actions: ["confirm", "record_cod_collection"] };
    vi.mocked(api.get).mockImplementation(async () => ({ data: { data: initial } }));
    vi.mocked(api.put).mockReturnValue(pendingUpdate.promise);
    render(<OrderDetailPage />, { wrapper: QueryWrapper });
    await screen.findByText(/ORD-42/);
    fireEvent.click(screen.getByRole("button", { name: "Confirm Order" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Confirm Order" }).hasAttribute("disabled")).toBe(true));
    expect(screen.getByRole("status").textContent).toContain("Đang lưu");
    expect(screen.getByRole("button", { name: "Đã thu tiền từ khách" }).hasAttribute("disabled")).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Confirm Order" }));
    expect(screen.getAllByText("Open").length).toBeGreaterThan(0);
    expect(api.put).toHaveBeenCalledTimes(1);
    pendingUpdate.resolve({ data: { data: { status: "confirmed", allowed_actions: ["record_cod_remittance"] } } });
    await waitFor(() => expect(screen.getAllByText("Confirmed").length).toBeGreaterThan(0));
    expect(screen.queryByRole("status")).toBeNull();
    expect(screen.queryByRole("button", { name: "Confirm Order" })).toBeNull();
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
    fireEvent.click(screen.getByRole("button", { name: "Confirm Order" }));
    await waitFor(() => expect(detailCalls).toBe(2));
    expect(screen.getByRole("status").textContent).toContain("Đang lưu");
    expect(screen.getByRole("button", { name: "Đã thu tiền từ khách" }).hasAttribute("disabled")).toBe(true);
    expect(api.put).toHaveBeenCalledTimes(1);
    resync.resolve({ data: { data: fresh } });
    await waitFor(() => expect(screen.getAllByText("Confirmed").length).toBeGreaterThan(0));
    expect(screen.queryByRole("button", { name: "Confirm Order" })).toBeNull();
    expect(screen.getByRole("button", { name: "Shop đã nhận tiền" })).toBeTruthy();
    expect(api.put).toHaveBeenCalledTimes(1);
  });
});
