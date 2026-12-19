import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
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

  it("uploads the original large evidence file and posts its media id on return", async () => {
    vi.mocked(api.get).mockResolvedValue({ data: { data: { ...order, fulfillment_status: "delivered" } } });
    vi.mocked(api.post).mockImplementation(async (url: string) => {
      if (url === "/admin/media") return { data: { data: { id: 55 } } };
      return { data: { data: {} } };
    });
    vi.stubGlobal("URL", { ...URL, createObjectURL: vi.fn(() => "blob:evidence"), revokeObjectURL: vi.fn() });
    try {
      const { container } = render(<OrderDetailPage />, { wrapper: QueryWrapper });
      await screen.findByText(/ORD-42/);
      const original = new File([new Uint8Array(1024 * 1024 + 1)], "evidence.png", { type: "image/png" });
      const input = container.querySelector('input[type="file"]') as HTMLInputElement;
      Object.defineProperty(input, "files", { configurable: true, value: [original] });
      fireEvent.change(input);
      fireEvent.click(screen.getByRole("button", { name: "Return to Inventory (RMA)" }));
      await waitFor(() =>
        expect(api.post).toHaveBeenCalledWith("/admin/media", expect.any(FormData), {
          headers: { "Content-Type": "multipart/form-data" },
        }),
      );
      const formData = vi.mocked(api.post).mock.calls.find(([url]) => url === "/admin/media")?.[1] as FormData;
      expect(formData.get("file")).toBe(original);
      expect(formData.get("alt_text")).toBe("Return ORD-42");
      expect(compressImageForUpload).not.toHaveBeenCalled();
      await waitFor(() =>
        expect(api.post).toHaveBeenCalledWith("/admin/orders/42/returns", {
          reason: "Customer returned item",
          status: "restocked",
          image_media_ids: [55],
        }),
      );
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
});
