import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "@/test-utils";

const push = vi.fn();
const searchGet = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useSearchParams: () => ({ get: searchGet }),
}));
vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("@/components/storefront/StoreHeader", () => ({
  default: () => <header data-testid="store-header" />,
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));
// The address picker is exercised by its own tests; here it is a controlled stub
// that lets the test drive street/province/ward selection and show server errors.
vi.mock("@/components/address/AddressFields", () => ({
  default: ({
    value,
    onChange,
    errors,
  }: {
    value: { street: string; provinceCode: number | null; provinceName: string; wardCode: number | null; wardName: string };
    onChange: (next: typeof value) => void;
    errors?: { street?: string; province?: string; ward?: string };
  }) => (
    <div>
      <input
        aria-label="Địa chỉ chi tiết"
        value={value.street}
        onChange={(event) => onChange({ ...value, street: event.target.value })}
      />
      <button
        type="button"
        onClick={() =>
          onChange({
            ...value,
            provinceCode: 79,
            provinceName: "Thành phố Hồ Chí Minh",
            wardCode: 26743,
            wardName: "Phường Bến Thành",
          })
        }
      >
        Chọn tỉnh/phường
      </button>
      {errors?.street ? <p role="alert">{errors.street}</p> : null}
      {errors?.province ? <p role="alert">{errors.province}</p> : null}
      {errors?.ward ? <p role="alert">{errors.ward}</p> : null}
    </div>
  ),
}));

import CheckoutPage from "./page";

const quote = {
  token: "quote-token-1",
  status: "ok",
  currency: "VND",
  expires_at: null,
  lines: [],
  subtotal: "100000.00",
  discount_total: "0.00",
  shipping_total: "0.00",
  tax_total: "0.00",
  grand_total: "100000.00",
  subtotal_dong: 100000,
  discount_dong: 0,
  shipping_dong: 0,
  tax_dong: 0,
  grand_total_dong: 100000,
  discount: null,
  shipping_policy: { code: "free", label: "Miễn phí", amount_dong: 0 },
  tax_profile: { status: "unconfigured", determined: false },
  seller: { name: "Shop Test", tenant_id: "t1", domain: "shop.test" },
  payment_methods: [{ code: "cod", label: "COD", available: true, requires_positive_total: false }],
};

const cart = {
  data: {
    items: [
      {
        id: 11,
        quantity: 1,
        variant: { price: "100000.00", product: { name: "Sản phẩm" } },
      },
    ],
  },
};

const mockGets = () => {
  vi.mocked(api.get).mockImplementation((url: string) => {
    if (url === "/checkout/sepay-bank-hub") {
      return Promise.resolve({ data: { data: { available: false } } });
    }
    if (url === "/cart") {
      return Promise.resolve({ data: cart });
    }
    return Promise.resolve({ data: { data: null } });
  });
};

const fillValidForm = () => {
  fireEvent.change(screen.getByLabelText(/Họ và tên/), { target: { value: "Nguyễn Văn A" } });
  fireEvent.change(screen.getByLabelText(/Số điện thoại/), { target: { value: "090 123 4567" } });
  fireEvent.change(screen.getByLabelText("Địa chỉ chi tiết"), { target: { value: "12 Lê Lợi" } });
  fireEvent.click(screen.getByRole("button", { name: "Chọn tỉnh/phường" }));
};

const submit = () => {
  fireEvent.click(screen.getByRole("button", { name: /Hoàn tất đặt hàng/ }));
};

afterEach(cleanup);

describe("storefront checkout validation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    searchGet.mockReturnValue(null);
    localStorage.setItem("cart_session_id", "session-test");
    sessionStorage.clear();
    mockGets();
    vi.mocked(api.post).mockImplementation((url: string) => {
      if (url === "/checkout/quote") {
        return Promise.resolve({ data: { data: quote } });
      }
      return Promise.resolve({ data: { data: { order_number: "ORD-1" } } });
    });
  });

  it("blocks an invalid phone client-side and never posts the order", async () => {
    render(<CheckoutPage />, { wrapper: QueryWrapper });
    await screen.findByRole("button", { name: /Hoàn tất đặt hàng/ });

    fillValidForm();
    fireEvent.change(screen.getByLabelText(/Số điện thoại/), { target: { value: "090abc1234" } });
    submit();

    expect(await screen.findByText("Số điện thoại không hợp lệ.")).toBeTruthy();
    expect(vi.mocked(api.post).mock.calls.some(([url]) => url === "/checkout")).toBe(false);
  });

  it("normalizes a formatted Vietnamese phone before submitting", async () => {
    render(<CheckoutPage />, { wrapper: QueryWrapper });
    await screen.findByRole("button", { name: /Hoàn tất đặt hàng/ });

    fillValidForm();
    submit();

    await waitFor(() => {
      const call = vi.mocked(api.post).mock.calls.find(([url]) => url === "/checkout");
      expect(call).toBeTruthy();
      expect((call?.[1] as { customer_phone: string }).customer_phone).toBe("0901234567");
    });
  });

  it("maps a Laravel 422 nested address error onto the address fields", async () => {
    vi.mocked(api.post).mockImplementation((url: string) => {
      if (url === "/checkout/quote") {
        return Promise.resolve({ data: { data: quote } });
      }
      return Promise.reject({
        response: {
          status: 422,
          data: {
            message: "The given data was invalid.",
            errors: {
              "shipping_address.address": ["Địa chỉ không hợp lệ."],
              "shipping_address.ward_code": ["Phường/xã không hợp lệ."],
            },
          },
        },
      });
    });

    render(<CheckoutPage />, { wrapper: QueryWrapper });
    await screen.findByRole("button", { name: /Hoàn tất đặt hàng/ });

    fillValidForm();
    submit();

    expect(await screen.findByText("Địa chỉ không hợp lệ.")).toBeTruthy();
    expect(screen.getByText("Phường/xã không hợp lệ.")).toBeTruthy();
    // Entered values survive the failed submit.
    expect((screen.getByLabelText(/Số điện thoại/) as HTMLInputElement).value).toBe("090 123 4567");
  });

  it("on quote_stale adopts the new quote, rotates the key and requires a second real submit", async () => {
    let orderAttempts = 0;
    vi.mocked(api.post).mockImplementation((url: string, body: unknown) => {
      if (url === "/checkout/quote") {
        return Promise.resolve({ data: { data: quote } });
      }
      if (url === "/checkout") {
        orderAttempts += 1;
        if (orderAttempts === 1) {
          return Promise.reject({
            response: {
              status: 409,
              data: {
                code: "quote_stale",
                message: "Giá đã thay đổi.",
                data: { ...quote, token: "quote-token-2", grand_total_dong: 120000 },
              },
            },
          });
        }
        return Promise.resolve({ data: { data: { order_number: "ORD-2" } } });
      }
      void body;
      return Promise.resolve({ data: { data: null } });
    });

    render(<CheckoutPage />, { wrapper: QueryWrapper });
    await screen.findByRole("button", { name: /Hoàn tất đặt hàng/ });

    fillValidForm();
    submit();

    // The stale notice shows with readable status backing and no navigation happened yet.
    const reprice = await screen.findByTestId("checkout-reprice");
    expect(reprice.className).toContain("bg-amber-50");
    expect(reprice.className).toContain("text-amber-900");
    expect(push).not.toHaveBeenCalled();
    expect(orderAttempts).toBe(1);

    submit();

    await waitFor(() => expect(push).toHaveBeenCalledWith("/checkout/success?order_number=ORD-2"));

    const orderCalls = vi
      .mocked(api.post)
      .mock.calls.filter(([url]) => url === "/checkout");
    expect(orderCalls).toHaveLength(2);
    const firstHeaders = orderCalls[0][2] as { headers?: Record<string, string> } | undefined;
    const secondHeaders = orderCalls[1][2] as { headers?: Record<string, string> } | undefined;
    expect(firstHeaders?.headers?.["Idempotency-Key"]).toBeTruthy();
    expect(secondHeaders?.headers?.["Idempotency-Key"]).toBeTruthy();
    expect(secondHeaders?.headers?.["Idempotency-Key"]).not.toBe(
      firstHeaders?.headers?.["Idempotency-Key"],
    );
    // The second submit carries the refreshed quote token.
    expect((orderCalls[1][1] as { quote_token: string }).quote_token).toBe("quote-token-2");
  });

  it("keeps payment choices accessible and uses tenant palette tokens", async () => {
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === "/checkout/sepay-bank-hub") {
        return Promise.resolve({ data: { data: { available: true } } });
      }
      if (url === "/cart") {
        return Promise.resolve({ data: cart });
      }
      return Promise.resolve({ data: { data: null } });
    });

    const { container } = render(<CheckoutPage />, { wrapper: QueryWrapper });
    await screen.findByRole("button", { name: /Hoàn tất đặt hàng/ });

    const cod = screen.getByRole("radio", { name: /Thanh toán khi nhận hàng \(COD\)/ });
    const banking = await screen.findByRole("radio", {
      name: /Chuyển khoản ngân hàng \(SePay\)/,
    });
    expect((cod as HTMLInputElement).checked).toBe(true);
    expect((banking as HTMLInputElement).checked).toBe(false);

    const codCard = cod.closest("label");
    expect(codCard?.className).toContain("border-tenant-primary");
    expect(codCard?.className).toContain("bg-tenant-background");

    fireEvent.click(banking);
    expect((banking as HTMLInputElement).checked).toBe(true);
    const bankingCard = banking.closest("label");
    expect(bankingCard?.className).toContain("border-tenant-primary");
    expect(bankingCard?.className).toContain("bg-tenant-background");

    const back = screen.getByRole("link", { name: /Quay lại giỏ hàng/ });
    expect(back.className).toContain("text-tenant-foreground");
    expect(back.className).toContain("hover:underline");
    expect(back.className).not.toContain("hover:text-tenant-primary");

    const submitButton = screen.getByRole("button", { name: /Hoàn tất đặt hàng/ });
    expect(submitButton.className).toContain("bg-tenant-primary");
    expect(submitButton.className).toContain("text-tenant-primary-foreground");

    expect(container.innerHTML).not.toMatch(
      /\b(?:bg|text|border|divide|ring)-(?:white|gray|slate|blue)(?:-\d+)?\b/,
    );
  });

  it("applies mobile-only field, label and touch-target safeguards", async () => {
    render(<CheckoutPage />, { wrapper: QueryWrapper });
    await screen.findByRole("button", { name: /Hoàn tất đặt hàng/ });

    const nameInput = screen.getByLabelText<HTMLInputElement>(/Họ và tên/);
    expect(nameInput.className).toContain("max-sm:text-base");
    expect(nameInput.className).toContain("max-sm:min-h-12");
    expect(nameInput.labels?.[0]?.className).toContain("max-sm:text-sm");

    const notes = screen.getByLabelText("Ghi chú đơn hàng");
    expect(notes.className).toContain("max-sm:text-base");

    const coupon = screen.getByPlaceholderText("VD: SAVE10");
    expect(coupon.className).toContain("max-sm:text-base");
    expect(coupon.className).toContain("max-sm:min-h-12");
    expect(coupon.parentElement?.querySelector("button")?.className).toContain("max-sm:min-h-12");

    const paymentLabel = screen
      .getByRole("radio", { name: /Thanh toán khi nhận hàng \(COD\)/ })
      .closest("label");
    expect(paymentLabel?.className).toContain("max-sm:min-h-12");

    const submitButton = screen.getByRole("button", { name: /Hoàn tất đặt hàng/ });
    expect(submitButton.className).toContain("max-sm:min-h-14");
  });
});
