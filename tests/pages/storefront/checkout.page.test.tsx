import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import api from "@/lib/api";
import { customerAddressesQueryKey } from "@/lib/customer-addresses";
import { createTestQueryClient, QueryWrapper } from "../../support/test-utils";

const { push, searchGet, authMock, customerMock } = vi.hoisted(() => ({
  push: vi.fn(),
  searchGet: vi.fn(),
  authMock: {
    account: null as { id: number; name: string; email: string } | null,
    customer: null as {
      id: number;
      name: string;
      phone?: string | null;
      default_address?: Record<string, string> | null;
    } | null,
  },
  customerMock: {
    token: null as string | null,
    get: vi.fn(),
    put: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn() }),
  useSearchParams: () => ({ get: searchGet }),
}));
vi.mock("@/components/storefront/CustomerAuthProvider", () => ({
  useCustomerAuth: () => authMock,
}));
vi.mock("@/lib/customerApi", () => ({
  default: {
    get: customerMock.get,
    put: customerMock.put,
    post: customerMock.post,
  },
  getCustomerToken: () => customerMock.token,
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

import CheckoutPage from "@/app/(storefront)/[store]/checkout/page";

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
  fireEvent.change(screen.getByLabelText(/Email/), { target: { value: "buyer@example.test" } });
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
    authMock.account = null;
    authMock.customer = null;
    customerMock.token = null;
    customerMock.get.mockResolvedValue({ data: { data: {} } });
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
      expect((call?.[1] as { quote_token: string }).quote_token).toBe("quote-token-1");
    });
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/checkout/success?order_number=ORD-1"),
    );
    expect(localStorage.getItem("cart_session_id")).toBeNull();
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

  it("submits the applied coupon token and routes SePay banking to the payment page", async () => {
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === "/checkout/sepay-bank-hub") {
        return Promise.resolve({ data: { data: { available: true } } });
      }
      if (url === "/cart") return Promise.resolve({ data: cart });
      return Promise.resolve({ data: { data: null } });
    });
    vi.mocked(api.post).mockImplementation((url: string, body: unknown) => {
      if (url === "/checkout/quote") {
        const coupon = (body as { coupon_code: string | null }).coupon_code;
        return Promise.resolve({
          data: { data: { ...quote, token: coupon === "SAVE10" ? "quote-coupon" : "quote-token-1" } },
        });
      }
      if (url === "/checkout") {
        return Promise.resolve({
          data: {
            data: { order_number: "ORD-QR" },
            meta: { bank_hub_payment_token: "bh-token" },
          },
        });
      }
      return Promise.resolve({ data: { data: null } });
    });

    render(<CheckoutPage />, { wrapper: QueryWrapper });
    await screen.findByRole("button", { name: /Hoàn tất đặt hàng/ });
    fillValidForm();

    const banking = await screen.findByRole("radio", {
      name: /Chuyển khoản ngân hàng \(SePay\)/,
    });
    fireEvent.click(banking);
    fireEvent.change(screen.getByPlaceholderText("VD: SAVE10"), {
      target: { value: "save10" },
    });
    expect(
      vi
        .mocked(api.post)
        .mock.calls.some(
          ([url, body]) =>
            url === "/checkout/quote" &&
            (body as { coupon_code?: string | null }).coupon_code === "SAVE10",
        ),
    ).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Áp dụng" }));

    await waitFor(() =>
      expect(
        vi
          .mocked(api.post)
          .mock.calls.some(
            ([url, body]) =>
              url === "/checkout/quote" &&
              (body as { coupon_code?: string | null }).coupon_code === "SAVE10",
          ),
      ).toBe(true),
    );
    await waitFor(() =>
      expect(
        (
          screen.getByRole("button", {
            name: /Hoàn tất đặt hàng/,
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(false),
    );

    submit();
    await waitFor(() => expect(push).toHaveBeenCalledWith("/checkout/payment?order_number=ORD-QR"));

    const orderCall = vi
      .mocked(api.post)
      .mock.calls.find(([url]) => url === "/checkout");
    expect(orderCall?.[1]).toMatchObject({
      payment_method: "banking",
      coupon_code: "SAVE10",
      quote_token: "quote-coupon",
    });
    expect(sessionStorage.getItem("sepay_payment_token:ORD-QR")).toBe("bh-token");
    expect(push).not.toHaveBeenCalledWith(
      "/checkout/success?order_number=ORD-QR",
    );
  });

  it("waits for quote readiness, keeps bank data while submitting and rejects a missing payment token without navigation", async () => {
    let resolveCheckout: ((value: unknown) => void) | null = null;
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === "/checkout/sepay-bank-hub") {
        return Promise.resolve({ data: { data: { available: true } } });
      }
      if (url === "/cart") return Promise.resolve({ data: cart });
      return Promise.resolve({ data: { data: null } });
    });
    vi.mocked(api.post).mockImplementation((url: string) => {
      if (url === "/checkout/quote") {
        return Promise.resolve({ data: { data: quote } });
      }
      if (url === "/checkout") {
        return new Promise((resolve) => {
          resolveCheckout = resolve;
        });
      }
      return Promise.resolve({ data: { data: null } });
    });

    render(<CheckoutPage />, { wrapper: QueryWrapper });
    await screen.findByRole("button", { name: /Hoàn tất đặt hàng/ });
    await waitFor(() =>
      expect(
        vi.mocked(api.post).mock.calls.some(([url]) => url === "/checkout/quote"),
      ).toBe(true),
    );
    fillValidForm();
    fireEvent.click(
      await screen.findByRole("radio", {
        name: /Chuyển khoản ngân hàng \(SePay\)/,
      }),
    );
    submit();

    await waitFor(() => expect(resolveCheckout).not.toBeNull());
    expect((screen.getByLabelText(/Họ và tên/) as HTMLInputElement).value).toBe(
      "Nguyễn Văn A",
    );
    expect(
      (screen.getByLabelText(/Số điện thoại/) as HTMLInputElement).value,
    ).toBe("090 123 4567");
    expect(
      (screen.getByLabelText("Địa chỉ chi tiết") as HTMLInputElement).value,
    ).toBe("12 Lê Lợi");

    await act(async () => {
      resolveCheckout?.({
        data: { data: { order_number: "ORD-NOTOKEN" } },
      });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect(api.post).toHaveBeenCalledWith(
      "/checkout",
      expect.objectContaining({
        payment_method: "banking",
        quote_token: "quote-token-1",
      }),
      expect.objectContaining({ headers: expect.any(Object) }),
    );
    expect(push).not.toHaveBeenCalled();
    expect(sessionStorage.getItem("sepay_payment_token:ORD-NOTOKEN")).toBeNull();
  });

  it.each([["suspended", "tenant_suspended"], ["active", "subscription_required"]])("blocks new checkout when storefront status is %s (%s)", async (status, code) => {
    let resolveCart: ((value: unknown) => void) | null = null;
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === "/tenant-info") {
        return Promise.resolve({
          data: {
            data: {
              status,
              open_for_sales: false,
              notice: { code, message: "Cửa hàng đang nghỉ" },
            },
          },
        });
      }
      if (url === "/cart") {
        return new Promise((resolve) => {
          resolveCart = resolve;
        });
      }
      return Promise.resolve({ data: { data: null } });
    });

    render(<CheckoutPage />, { wrapper: QueryWrapper });
    await waitFor(() => expect(resolveCart).not.toBeNull());
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await act(async () => {
      resolveCart?.({ data: cart });
    });

    const notice = await screen.findByTestId("checkout-suspended");
    expect(notice.textContent).toContain("Cửa hàng đang nghỉ");
    const submitButton = screen.getByRole("button", {
      name: "Cửa hàng tạm dừng nhận đơn",
    }) as HTMLButtonElement;
    expect(submitButton.disabled).toBe(true);
    expect(screen.getByText("Sản phẩm")).toBeTruthy();
    expect(vi.mocked(api.post).mock.calls.some(([url]) => url === "/checkout")).toBe(false);
    expect(vi.mocked(api.post).mock.calls.some(([url]) => url === "/checkout/quote")).toBe(false);
  });

  it("blocks ordering while cart lines are still syncing", async () => {
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url === "/cart") {
        return Promise.resolve({
          data: {
            data: {
              items: [
                {
                  id: -1,
                  quantity: 1,
                  variant: { price: "100000.00", product: { name: "Sản phẩm" } },
                },
              ],
            },
          },
        });
      }
      return Promise.resolve({ data: { data: null } });
    });

    render(<CheckoutPage />, { wrapper: QueryWrapper });

    expect(await screen.findByText("Đang cập nhật giá từ cửa hàng...")).toBeTruthy();
    const submitButton = document.querySelector(
      'button[type="submit"]',
    ) as HTMLButtonElement;
    expect(submitButton.disabled).toBe(true);
    expect(vi.mocked(api.post).mock.calls.some(([url]) => url === "/checkout")).toBe(false);
    expect(vi.mocked(api.post).mock.calls.some(([url]) => url === "/checkout/quote")).toBe(false);
  });

  it("autofills signed-in email and default saved address, then switches saved address", async () => {
    const first = {
      id: "11111111-1111-4111-8111-111111111111",
      name: "An",
      phone: "0901111111",
      street: "12 Lê Lợi",
      city: "TP.HCM",
      ward: "Bến Thành",
      province_code: 79,
      ward_code: 26743,
      is_default: true,
    };
    const second = {
      ...first,
      id: "22222222-2222-4222-8222-222222222222",
      name: "Bình",
      phone: "0902222222",
      street: "2 Hàm Nghi",
      is_default: false,
    };
    authMock.account = { id: 1, name: "Buyer", email: "buyer@example.test" };
    authMock.customer = { id: 9, name: "Buyer", phone: "0901234567" };
    customerMock.get.mockResolvedValue({ data: { data: {}, meta: { addresses: [first, second] } } });

    render(<CheckoutPage />, { wrapper: QueryWrapper });
    await screen.findByRole("button", { name: /Hoàn tất đặt hàng/ });

    await waitFor(() => expect((screen.getByLabelText(/Họ và tên/) as HTMLInputElement).value).toBe("An"));
    expect((screen.getByLabelText(/Số điện thoại/) as HTMLInputElement).value).toBe("0901111111");
    expect((screen.getByLabelText(/Email/) as HTMLInputElement).value).toBe("buyer@example.test");
    expect((screen.getByLabelText("Địa chỉ chi tiết") as HTMLInputElement).value).toBe("12 Lê Lợi");
    expect((screen.getByLabelText("Chọn địa chỉ đã lưu") as HTMLSelectElement).value).toBe(first.id);

    fireEvent.change(screen.getByLabelText("Chọn địa chỉ đã lưu"), { target: { value: second.id } });
    await waitFor(() => expect((screen.getByLabelText(/Họ và tên/) as HTMLInputElement).value).toBe("Bình"));
    expect((screen.getByLabelText(/Số điện thoại/) as HTMLInputElement).value).toBe("0902222222");
    expect((screen.getByLabelText("Địa chỉ chi tiết") as HTMLInputElement).value).toBe("2 Hàm Nghi");
  });

  it("preserves manual edits when saved addresses finish loading", async () => {
    let resolveAddresses: (value: unknown) => void = () => {};
    authMock.account = { id: 1, name: "Buyer", email: "buyer@example.test" };
    authMock.customer = { id: 9, name: "Buyer", phone: "0901234567" };
    customerMock.get.mockReturnValue(
      new Promise((resolve) => {
        resolveAddresses = resolve;
      }),
    );

    render(<CheckoutPage />, { wrapper: QueryWrapper });
    await screen.findByRole("button", { name: /Hoàn tất đặt hàng/ });

    fireEvent.change(screen.getByLabelText(/Họ và tên/), { target: { value: "Khách Tự Nhập" } });
    fireEvent.change(screen.getByLabelText(/Số điện thoại/), { target: { value: "0987654321" } });
    fireEvent.change(screen.getByLabelText("Địa chỉ chi tiết"), { target: { value: "99 Tự Do" } });

    await act(async () => {
      resolveAddresses({
        data: {
          data: {},
          meta: {
            addresses: [
              {
                id: "11111111-1111-4111-8111-111111111111",
                name: "An",
                phone: "0901111111",
                street: "12 Lê Lợi",
                city: "TP.HCM",
                ward: "Bến Thành",
                province_code: 79,
                ward_code: 26743,
                is_default: true,
              },
            ],
          },
        },
      });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    expect((screen.getByLabelText(/Họ và tên/) as HTMLInputElement).value).toBe("Khách Tự Nhập");
    expect((screen.getByLabelText(/Số điện thoại/) as HTMLInputElement).value).toBe("0987654321");
    expect((screen.getByLabelText("Địa chỉ chi tiết") as HTMLInputElement).value).toBe("99 Tự Do");
    expect((screen.getByLabelText(/Email/) as HTMLInputElement).value).toBe("buyer@example.test");
  });

  it("saves the address after success but never blocks or duplicates checkout if saving fails", async () => {
    const saved = {
      id: "11111111-1111-4111-8111-111111111111",
      name: "An",
      phone: "0901111111",
      street: "1 Lê Lợi",
      city: "TP.HCM",
      ward: "Bến Thành",
      province_code: 79,
      ward_code: 26743,
      is_default: true,
    };
    authMock.account = { id: 1, name: "Buyer", email: "buyer@example.test" };
    authMock.customer = { id: 9, name: "Buyer", phone: "0901234567" };
    customerMock.token = "tok";
    customerMock.get.mockResolvedValue({ data: { data: {}, meta: { addresses: [saved] } } });
    customerMock.post.mockImplementation((url: string) => Promise.resolve(
      url === "/checkout/quote" ? { data: { data: quote } } : { data: { data: { order_number: "ORD-SAVE" } } },
    ));
    customerMock.put.mockRejectedValue(new Error("save failed"));

    render(<CheckoutPage />, { wrapper: QueryWrapper });
    await screen.findByRole("button", { name: /Hoàn tất đặt hàng/ });
    await waitFor(() => expect((screen.getByLabelText(/Họ và tên/) as HTMLInputElement).value).toBe("An"));
    fillValidForm();
    fireEvent.click(screen.getByLabelText(/Lưu địa chỉ này vào sổ địa chỉ/));
    submit();

    await waitFor(() => expect(push).toHaveBeenCalledWith("/checkout/success?order_number=ORD-SAVE"));
    await waitFor(() => expect(customerMock.put).toHaveBeenCalledTimes(1));
    expect(customerMock.put).toHaveBeenCalledWith(
      "/customer/addresses",
      expect.objectContaining({
        address: { street: "1 Lê Lợi", city: "TP.HCM", ward: "Bến Thành", province_code: 79, ward_code: 26743 },
        addresses: expect.arrayContaining([
          expect.objectContaining({ id: saved.id, is_default: true }),
          expect.objectContaining({ name: "Nguyễn Văn A", is_default: false }),
        ]),
      }),
    );
    expect(customerMock.post.mock.calls.filter(([url]) => url === "/checkout")).toHaveLength(1);
    expect(vi.mocked(api.post).mock.calls.some(([url]) => url === "/checkout")).toBe(false);
  });

  it("defaults the optional save checkbox to unchecked and skips saving", async () => {
    authMock.account = { id: 1, name: "Buyer", email: "buyer@example.test" };
    authMock.customer = { id: 9, name: "Buyer", phone: "0901234567" };
    customerMock.token = "tok";
    customerMock.get.mockResolvedValue({ data: { data: {}, meta: { addresses: [] } } });
    customerMock.post.mockImplementation((url: string) => Promise.resolve(
      url === "/checkout/quote" ? { data: { data: quote } } : { data: { data: { order_number: "ORD-NOSAVE" } } },
    ));

    render(<CheckoutPage />, { wrapper: QueryWrapper });
    await screen.findByRole("button", { name: /Hoàn tất đặt hàng/ });
    fillValidForm();
    const checkbox = screen.getByLabelText(/Lưu địa chỉ này vào sổ địa chỉ/) as HTMLInputElement;
    expect(checkbox.checked).toBe(false);
    submit();

    await waitFor(() => expect(push).toHaveBeenCalledWith("/checkout/success?order_number=ORD-NOSAVE"));
    expect(customerMock.put).not.toHaveBeenCalled();
  });

  it("skips address save safely and notifies when the fresh book fetch fails", async () => {
    const saved = {
      id: "11111111-1111-4111-8111-111111111111",
      name: "An",
      phone: "0901111111",
      street: "1 Lê Lợi",
      city: "TP.HCM",
      ward: "Bến Thành",
      province_code: 79,
      ward_code: 26743,
      is_default: true,
    };
    authMock.account = { id: 1, name: "Buyer", email: "buyer@example.test" };
    authMock.customer = { id: 9, name: "Buyer", phone: "0901234567" };
    customerMock.token = "tok";
    customerMock.get
      .mockResolvedValueOnce({ data: { data: {}, meta: { addresses: [saved] } } })
      .mockRejectedValueOnce(new Error("get failed"));
    customerMock.post.mockImplementation((url: string) => Promise.resolve(
      url === "/checkout/quote" ? { data: { data: quote } } : { data: { data: { order_number: "ORD-GETFAIL" } } },
    ));

    render(<CheckoutPage />, { wrapper: QueryWrapper });
    await screen.findByRole("button", { name: /Hoàn tất đặt hàng/ });
    await waitFor(() => expect((screen.getByLabelText(/Họ và tên/) as HTMLInputElement).value).toBe("An"));
    fillValidForm();
    fireEvent.click(screen.getByLabelText(/Lưu địa chỉ này vào sổ địa chỉ/));
    submit();

    await waitFor(() => expect(push).toHaveBeenCalledWith("/checkout/success?order_number=ORD-GETFAIL"));
    expect(customerMock.put).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith("Không thể lưu địa chỉ vào sổ địa chỉ. Đơn hàng vẫn được tạo.");
    expect(customerMock.post.mock.calls.filter(([url]) => url === "/checkout")).toHaveLength(1);
    expect(vi.mocked(api.post).mock.calls.some(([url]) => url === "/checkout")).toBe(false);
  });

  it("merges the freshly fetched book and updates the scoped customer query cache", async () => {
    const savedA = {
      id: "11111111-1111-4111-8111-111111111111",
      name: "An",
      phone: "0901111111",
      street: "1 Lê Lợi",
      city: "TP.HCM",
      ward: "Bến Thành",
      province_code: 79,
      ward_code: 26743,
      is_default: true,
    };
    const savedB = {
      ...savedA,
      id: "22222222-2222-4222-8222-222222222222",
      name: "Bình",
      phone: "0902222222",
      street: "2 Hàm Nghi",
      is_default: false,
    };
    authMock.account = { id: 1, name: "Buyer", email: "buyer@example.test" };
    authMock.customer = { id: 9, name: "Buyer", phone: "0901234567" };
    customerMock.token = "tok";
    customerMock.get
      .mockResolvedValueOnce({ data: { data: {}, meta: { addresses: [savedA] } } })
      .mockResolvedValueOnce({ data: { data: {}, meta: { addresses: [savedA, savedB] } } });
    customerMock.post.mockImplementation((url: string) => Promise.resolve(
      url === "/checkout/quote" ? { data: { data: quote } } : { data: { data: { order_number: "ORD-FRESH" } } },
    ));
    customerMock.put.mockResolvedValue({ data: { data: {}, meta: { addresses: [savedA, savedB] } } });

    const client = createTestQueryClient();
    render(
      <QueryClientProvider client={client}>
        <CheckoutPage />
      </QueryClientProvider>,
    );
    await screen.findByRole("button", { name: /Hoàn tất đặt hàng/ });
    await waitFor(() => expect((screen.getByLabelText(/Họ và tên/) as HTMLInputElement).value).toBe("An"));
    fillValidForm();
    fireEvent.click(screen.getByLabelText(/Lưu địa chỉ này vào sổ địa chỉ/));
    submit();

    await waitFor(() => expect(push).toHaveBeenCalledWith("/checkout/success?order_number=ORD-FRESH"));
    await waitFor(() => expect(customerMock.put).toHaveBeenCalledTimes(1));
    const payload = customerMock.put.mock.calls[0][1] as {
      address: { street: string };
      addresses: Array<Record<string, unknown>>;
    };
    expect(payload.address.street).toBe("1 Lê Lợi");
    expect(payload.addresses).toHaveLength(3);
    expect(payload.addresses.map((item) => item.id)).toEqual(
      expect.arrayContaining([savedA.id, savedB.id]),
    );
    expect(payload.addresses.some((item) => item.name === "Nguyễn Văn A")).toBe(true);
    const cached = client.getQueryData<Array<{ name: string }>>(customerAddressesQueryKey(9));
    expect(cached?.some((item) => item.name === "Nguyễn Văn A")).toBe(true);
    expect(client.getQueryState(customerAddressesQueryKey(9))?.isInvalidated).toBe(true);
  });

  it("uses the fresh book and keeps cache when the autofill query resolves late", async () => {
    let resolveInitial: (value: unknown) => void = () => {};
    const saved = {
      id: "11111111-1111-4111-8111-111111111111",
      name: "An",
      phone: "0901111111",
      street: "1 Lê Lợi",
      city: "TP.HCM",
      ward: "Bến Thành",
      province_code: 79,
      ward_code: 26743,
      is_default: true,
    };
    authMock.account = { id: 1, name: "Buyer", email: "buyer@example.test" };
    authMock.customer = { id: 9, name: "Buyer", phone: "0901234567" };
    customerMock.token = "tok";
    customerMock.get
      .mockReturnValueOnce(new Promise((resolve) => { resolveInitial = resolve; }))
      .mockResolvedValueOnce({ data: { data: {}, meta: { addresses: [saved] } } });
    customerMock.post.mockImplementation((url: string) => Promise.resolve(
      url === "/checkout/quote" ? { data: { data: quote } } : { data: { data: { order_number: "ORD-LATE" } } },
    ));
    customerMock.put.mockResolvedValue({ data: { data: {} } });

    const client = createTestQueryClient();
    render(
      <QueryClientProvider client={client}>
        <CheckoutPage />
      </QueryClientProvider>,
    );
    await screen.findByRole("button", { name: /Hoàn tất đặt hàng/ });
    fillValidForm();
    fireEvent.click(screen.getByLabelText(/Lưu địa chỉ này vào sổ địa chỉ/));
    submit();

    await waitFor(() => expect(push).toHaveBeenCalledWith("/checkout/success?order_number=ORD-LATE"));
    await waitFor(() => expect(customerMock.put).toHaveBeenCalledTimes(1));
    const payload = customerMock.put.mock.calls[0][1] as {
      address: { street: string };
      addresses: Array<Record<string, unknown>>;
    };
    expect(payload.address.street).toBe("1 Lê Lợi");
    expect(payload.addresses).toHaveLength(2);
    expect(payload.addresses.map((item) => item.id)).toEqual(expect.arrayContaining([saved.id]));
    expect(payload.addresses.some((item) => item.name === "Nguyễn Văn A")).toBe(true);
    await act(async () => {
      resolveInitial({ data: { data: {}, meta: { addresses: [] } } });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    const cached = client.getQueryData<Array<{ name: string }>>(customerAddressesQueryKey(9));
    expect(cached?.some((item) => item.name === "Nguyễn Văn A")).toBe(true);
  });

  it("requires a valid email for guest checkout", async () => {
    render(<CheckoutPage />, { wrapper: QueryWrapper });
    await screen.findByRole("button", { name: /Hoàn tất đặt hàng/ });

    fillValidForm();
    const emailInput = screen.getByLabelText(/Email/);
    expect(emailInput.getAttribute("aria-required")).toBe("true");
    fireEvent.change(emailInput, { target: { value: "" } });
    submit();

    expect(await screen.findByText("Vui lòng nhập email.")).toBeTruthy();
    expect(vi.mocked(api.post).mock.calls.some(([url]) => url === "/checkout")).toBe(false);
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

  it("keeps the initial quote while editing the coupon draft and shows an invalid coupon 422 once", async () => {
    const orderBodies: Array<Record<string, unknown>> = [];
    vi.mocked(api.post).mockImplementation((url: string, body: unknown) => {
      if (url === "/checkout/quote") {
        const coupon = (body as { coupon_code: string | null }).coupon_code;
        if (coupon === "ZZQ") {
          return Promise.reject({
            response: {
              status: 422,
              data: {
                message: 'Mã giảm giá "ZZQ" không tồn tại.',
                code: "discount_unknown",
              },
            },
          });
        }
        return Promise.resolve({ data: { data: quote } });
      }
      if (url === "/checkout") {
        orderBodies.push(body as Record<string, unknown>);
        return Promise.resolve({ data: { data: { order_number: "ORD-BASE" } } });
      }
      return Promise.resolve({ data: { data: null } });
    });

    render(<CheckoutPage />, { wrapper: QueryWrapper });
    await screen.findByRole("button", { name: /Hoàn tất đặt hàng/ });
    const quoteCalls = () =>
      vi.mocked(api.post).mock.calls.filter(([url]) => url === "/checkout/quote");
    expect(quoteCalls()).toHaveLength(1);

    const coupon = screen.getByPlaceholderText("VD: SAVE10");
    for (const value of ["Z", "ZZ", "ZZQ", "ZZQ pasted", ""]) {
      fireEvent.change(coupon, { target: { value } });
    }
    fireEvent.blur(coupon);
    expect(quoteCalls()).toHaveLength(1);

    fireEvent.change(coupon, { target: { value: "zzq" } });
    fireEvent.click(screen.getByRole("button", { name: "Áp dụng" }));
    await waitFor(() => expect(quoteCalls()).toHaveLength(2));

    const error = await screen.findByText('Mã giảm giá "ZZQ" không tồn tại.');
    expect(screen.getAllByText('Mã giảm giá "ZZQ" không tồn tại.')).toHaveLength(1);
    expect(error.getAttribute("role")).toBe("alert");
    await waitFor(() =>
      expect(
        (
          screen.getByRole("button", {
            name: /Hoàn tất đặt hàng/,
          }) as HTMLButtonElement
        ).disabled,
      ).toBe(false),
    );

    fillValidForm();
    submit();
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/checkout/success?order_number=ORD-BASE"),
    );
    expect(orderBodies[0]).toMatchObject({
      coupon_code: null,
      quote_token: "quote-token-1",
    });
  });

  it("requests a fresh base quote when clearing an applied coupon", async () => {
    const orderBodies: Array<Record<string, unknown>> = [];
    let baseQuotes = 0;
    vi.mocked(api.post).mockImplementation((url: string, body: unknown) => {
      if (url === "/checkout/quote") {
        const coupon = (body as { coupon_code: string | null }).coupon_code;
        if (coupon === "SAVE10") {
          return Promise.resolve({
            data: {
              data: { ...quote, token: "quote-coupon", grand_total_dong: 90000 },
            },
          });
        }
        baseQuotes += 1;
        return Promise.resolve({
          data: {
            data: {
              ...quote,
              token: baseQuotes === 1 ? "quote-token-1" : "quote-token-fresh",
              grand_total_dong: 100000,
            },
          },
        });
      }
      if (url === "/checkout") {
        orderBodies.push(body as Record<string, unknown>);
        return Promise.resolve({ data: { data: { order_number: "ORD-CLEAR" } } });
      }
      return Promise.resolve({ data: { data: null } });
    });

    render(<CheckoutPage />, { wrapper: QueryWrapper });
    await screen.findByRole("button", { name: /Hoàn tất đặt hàng/ });
    const quoteCalls = () =>
      vi.mocked(api.post).mock.calls.filter(([url]) => url === "/checkout/quote");

    const coupon = screen.getByPlaceholderText("VD: SAVE10");
    fireEvent.change(coupon, { target: { value: "save10" } });
    fireEvent.click(screen.getByRole("button", { name: "Áp dụng" }));
    await waitFor(() => expect(quoteCalls()).toHaveLength(2));
    await waitFor(() =>
      expect(
        (screen.getByRole("button", { name: /Hoàn tất đặt hàng/ }) as HTMLButtonElement).disabled,
      ).toBe(false),
    );

    fireEvent.change(coupon, { target: { value: "" } });
    expect(quoteCalls()).toHaveLength(2);
    fireEvent.click(screen.getByRole("button", { name: "Áp dụng" }));
    await waitFor(() => expect(quoteCalls()).toHaveLength(3));
    expect(quoteCalls()[2][1]).toMatchObject({ coupon_code: null });
    await waitFor(() =>
      expect(
        (screen.getByRole("button", { name: /Hoàn tất đặt hàng/ }) as HTMLButtonElement).disabled,
      ).toBe(false),
    );

    fireEvent.change(coupon, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Áp dụng" }));
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(quoteCalls()).toHaveLength(3);

    fillValidForm();
    submit();
    await waitFor(() =>
      expect(push).toHaveBeenCalledWith("/checkout/success?order_number=ORD-CLEAR"),
    );
    expect(orderBodies[0]).toMatchObject({
      coupon_code: null,
      quote_token: "quote-token-fresh",
    });
  });
});
