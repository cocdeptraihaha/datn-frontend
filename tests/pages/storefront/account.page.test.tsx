import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import customerApi from "@/lib/customerApi";
import { parseStoredAddress } from "@/lib/provinces";
import { QueryWrapper } from "../../support/test-utils";
import AccountPage from "@/app/(storefront)/[store]/account/page";

const { authMock, ordersMock, routerMock, loginMock } = vi.hoisted(() => ({
  authMock: {
    account: { id: 1, name: "Buyer", email: "buyer@example.test" },
    customer: {
      id: 9,
      name: "Buyer",
      gender: "male",
      default_address: {
        street: "12 Lê Lợi",
        city: "TP.HCM",
        ward: "Bến Thành",
        province_code: 79,
        ward_code: 26743,
      },
    },
    loading: false,
    logout: vi.fn(),
    refresh: vi.fn().mockResolvedValue(undefined),
    requestOtp: vi.fn(),
    verifyOtp: vi.fn(),
  },
  ordersMock: { orders: [] as Array<Record<string, unknown>> },
  routerMock: { push: vi.fn() },
  loginMock: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => routerMock,
}));
vi.mock("@/components/storefront/CustomerAuthProvider", () => ({
  useCustomerAuth: () => authMock,
}));
vi.mock("@/components/storefront/CustomerLoginProvider", () => ({
  useCustomerLogin: () => ({ openLogin: loginMock }),
}));
vi.mock("@/lib/customerApi", () => ({
  default: { put: vi.fn(), get: vi.fn(), post: vi.fn() },
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("@/features/customer-orders/queries", async () => {
  const actual = await vi.importActual<typeof import("@/features/customer-orders/queries")>("@/features/customer-orders/queries");
  return {
    ...actual,
    useCustomerOrderHistoryQuery: () => ({
      data: { orders: ordersMock.orders, pageInfo: null },
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    }),
    useCustomerOrderDetailQuery: () => ({
      data: undefined,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    }),
  };
});
vi.mock("@/lib/provinces", async () => {
  const actual = await vi.importActual<typeof import("@/lib/provinces")>("@/lib/provinces");
  return { ...actual, parseStoredAddress: vi.fn().mockResolvedValue({}) };
});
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
        onClick={() => onChange({ ...value, provinceCode: null, provinceName: "", wardCode: null, wardName: "" })}
      >
        Xóa tỉnh/phường
      </button>
      {errors?.street ? <p role="alert">{errors.street}</p> : null}
      {errors?.province ? <p role="alert">{errors.province}</p> : null}
      {errors?.ward ? <p role="alert">{errors.ward}</p> : null}
    </div>
  ),
}));

const put = customerApi.put as unknown as ReturnType<typeof vi.fn>;
const get = customerApi.get as unknown as ReturnType<typeof vi.fn>;

const renderAccount = () =>
  render(
    <QueryWrapper>
      <AccountPage />
    </QueryWrapper>,
  );

afterEach(cleanup);

describe("account page", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    ordersMock.orders = [];
    authMock.refresh.mockResolvedValue(undefined);
    (parseStoredAddress as unknown as ReturnType<typeof vi.fn>).mockResolvedValue({
      street: "",
      provinceCode: null,
      provinceName: "",
      wardCode: null,
      wardName: "",
    });
  });

  it("blocks a blank profile name and never PUTs", async () => {
    renderAccount();
    fireEvent.click(screen.getByRole("button", { name: "Hồ sơ" }));

    fireEvent.change(screen.getByLabelText("Họ tên"), { target: { value: "   " } });
    fireEvent.click(screen.getByRole("button", { name: "Cập nhật hồ sơ" }));

    expect(await screen.findByText("Vui lòng nhập họ và tên.")).toBeTruthy();
    expect(put).not.toHaveBeenCalled();
  });

  it("saves a trimmed profile and refreshes", async () => {
    put.mockResolvedValue({ data: { data: {} } });
    renderAccount();
    fireEvent.click(screen.getByRole("button", { name: "Hồ sơ" }));

    fireEvent.change(screen.getByLabelText("Họ tên"), { target: { value: "  Nguyễn An  " } });
    fireEvent.click(screen.getByRole("button", { name: "Cập nhật hồ sơ" }));

    await waitFor(() => expect(put).toHaveBeenCalledWith("/customer/profile", {
      name: "Nguyễn An",
      gender: "male",
    }));
    await waitFor(() => expect(authMock.refresh).toHaveBeenCalled());
  });

  it("blocks an address missing province/ward and never PUTs", async () => {
    renderAccount();
    fireEvent.click(screen.getByRole("button", { name: "Địa chỉ giao hàng" }));

    fireEvent.click(screen.getByRole("button", { name: "Xóa tỉnh/phường" }));
    fireEvent.click(screen.getByRole("button", { name: "Lưu địa chỉ" }));

    expect(await screen.findByText("Vui lòng chọn tỉnh/thành.")).toBeTruthy();
    expect(screen.getByText("Vui lòng chọn phường/xã.")).toBeTruthy();
    expect(put).not.toHaveBeenCalled();
  });

  it("saves the address payload the backend expects", async () => {
    put.mockResolvedValue({ data: { data: {} } });
    renderAccount();
    fireEvent.click(screen.getByRole("button", { name: "Địa chỉ giao hàng" }));

    fireEvent.click(screen.getByRole("button", { name: "Lưu địa chỉ" }));

    await waitFor(() => expect(put).toHaveBeenCalledWith("/customer/addresses", {
      address: {
        street: "12 Lê Lợi",
        city: "TP.HCM",
        ward: "Bến Thành",
        province_code: 79,
        ward_code: 26743,
      },
    }));
  });

  it("uses tenant palette tokens for account links, controls and active tabs", () => {
    const { container } = renderAccount();

    const homeLink = screen.getByRole("link", { name: "Quay lại cửa hàng" });
    expect(homeLink.className).toContain("text-tenant-foreground");
    expect(homeLink.className).toContain("underline");
    expect(homeLink.className).not.toContain("text-tenant-primary");

    const heading = screen.getByRole("heading", { level: 1, name: "Tài khoản của tôi" });
    expect(heading.className).toContain("text-tenant-foreground");
    expect(heading.className).not.toContain("text-tenant-primary");

    const search = screen.getByPlaceholderText("ORD-...");
    expect(search.className).toContain("bg-tenant-surface");
    expect(search.className).toContain("text-tenant-foreground");
    expect(search.className).not.toMatch(/bg-white|slate-|gray-/);

    const submit = screen.getByRole("button", { name: "Tìm" });
    expect(submit.className).toContain("bg-tenant-primary");
    expect(submit.className).toContain("text-tenant-primary-foreground");
    expect(submit.className).not.toContain("text-white");

    const activeTab = screen.getByRole("button", { name: "Lịch sử đơn hàng" });
    expect(activeTab.className).toContain("bg-tenant-primary");
    expect(activeTab.className).toContain("text-tenant-primary-foreground");

    const sort = screen.getByDisplayValue("Mới nhất");
    expect(sort.className).toContain("bg-tenant-surface");
    expect(sort.className).not.toContain("bg-white");

    expect(container.innerHTML).not.toMatch(/\b(?:bg|text|border)-(?:slate|gray)-\d/);
    expect(container.innerHTML).not.toMatch(/\b(?:bg|text)-white\b/);
  });

  it("uses tenant palette tokens for profile and address inputs", () => {
    const { container } = renderAccount();

    fireEvent.click(screen.getByRole("button", { name: "Hồ sơ" }));
    const nameInput = screen.getByLabelText("Họ tên");
    expect(nameInput.className).toContain("bg-tenant-surface");
    expect(nameInput.className).toContain("text-tenant-foreground");
    expect(nameInput.className).not.toContain("bg-white");

    const emailInput = screen.getByDisplayValue("buyer@example.test");
    expect(emailInput.className).toContain("read-only:bg-tenant-background");

    fireEvent.click(screen.getByRole("button", { name: "Địa chỉ giao hàng" }));
    expect(screen.getByRole("button", { name: "Lưu địa chỉ" }).className).toContain(
      "text-tenant-primary-foreground",
    );

    expect(container.innerHTML).not.toMatch(/\b(?:bg|text|border)-(?:slate|gray)-\d/);
    expect(container.innerHTML).not.toMatch(/\b(?:bg|text)-white\b/);
  });

  it("renders resume and paid-only receipt actions for matching orders", () => {
    ordersMock.orders = [
      {
        id: 42,
        order_number: "ORD-42",
        status: "open",
        financial_status: "pending",
        fulfillment_status: "unfulfilled",
        payment_method: "banking",
        grand_total: 240000,
        created_at: "2026-12-18T10:00:00Z",
        items: [{ id: 1, product_name: "Trà", quantity: 1, total: 240000 }],
      },
      {
        id: 43,
        order_number: "ORD-43",
        status: "completed",
        financial_status: "paid",
        fulfillment_status: "delivered",
        payment_method: "banking",
        grand_total: 180000,
        created_at: "2026-12-17T10:00:00Z",
        items: [{ id: 2, product_name: "Bánh", quantity: 1, total: 180000 }],
      },
    ];

    renderAccount();

    expect(
      screen.getByRole("button", { name: "Tiếp tục thanh toán" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Tải biên nhận A4" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Tải biên nhận K80" }),
    ).toBeTruthy();
  });

  it("shows the login prompt for signed-out visitors and opens login", () => {
    const auth = authMock as unknown as { customer: unknown };
    const originalCustomer = auth.customer;
    try {
      auth.customer = null;
      renderAccount();

      expect(
        screen.getByRole("heading", { name: "Đăng nhập để xem tài khoản" }),
      ).toBeTruthy();
      expect(screen.queryByRole("heading", { name: "Tài khoản của tôi" })).toBeNull();

      fireEvent.click(screen.getByRole("button", { name: "Đăng nhập" }));
      expect(loginMock).toHaveBeenCalledTimes(1);
    } finally {
      auth.customer = originalCustomer;
    }
  });

  it("shows the session loading state instead of authenticated content", () => {
    const auth = authMock as unknown as { loading: boolean };
    auth.loading = true;
    try {
      const { container } = renderAccount();
      expect(container.querySelector(".animate-spin")).toBeTruthy();
      expect(screen.queryByRole("heading", { name: "Tài khoản của tôi" })).toBeNull();
    } finally {
      auth.loading = false;
    }
  });

  it("opens the payment notices tab and loads notices", async () => {
    get.mockResolvedValue({
      data: {
        data: [
          {
            id: 1,
            type: "payment_paid",
            message: "Đã nhận tiền",
            order_number: "ORD-1",
            read_at: null,
          },
        ],
      },
    });

    renderAccount();
    fireEvent.click(
      screen.getByRole("button", { name: "Thông báo thanh toán" }),
    );

    expect(
      await screen.findByText("Thanh toán thành công"),
    ).toBeTruthy();
    expect(get).toHaveBeenCalledWith(
      "/customer/payment-notices",
      expect.objectContaining({ signal: expect.anything() }),
    );
  });
});
