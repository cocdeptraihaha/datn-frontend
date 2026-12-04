import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "@/test-utils";
import OrderDetailPage from "./page";

vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useParams: () => ({ identifier: "42" }),
}));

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
});
