import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import customerApi from "@/lib/customerApi";
import { parseStoredAddress } from "@/lib/provinces";
import { QueryWrapper } from "../../support/test-utils";
import AccountPage from "@/app/(storefront)/[store]/account/page";
import { StorefrontThemeProvider } from "@/components/storefront/StorefrontThemeProvider";
import type { StorefrontTheme } from "@/lib/storefront-theme";

const { authMock, ordersMock, routerMock, loginMock, historyMock } = vi.hoisted(() => ({
  authMock: {
    account: { id: 1, name: "Buyer", email: "buyer@example.test" },
    customer: {
      id: 9,
      name: "Buyer",
      phone: "0901234567",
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
  ordersMock: { orders: [] as Array<Record<string, unknown>>, pageInfo: null as { page: number; lastPage: number; perPage: number; total: number } | null },
  routerMock: { push: vi.fn() },
  loginMock: vi.fn(),
  historyMock: { calls: [] as unknown[][] },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => routerMock,
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock("@/components/storefront/CustomerAuthProvider", () => ({
  useCustomerAuth: () => authMock,
}));
vi.mock("@/components/storefront/CustomerLoginProvider", () => ({
  useCustomerLogin: () => ({ openLogin: loginMock }),
}));
vi.mock("@/components/storefront/useStorefrontSuspension", () => ({
  useStorefrontSuspension: () => ({ openForSales: true, suspended: false, notice: null }),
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
    useCustomerOrderHistoryQuery: (...args: unknown[]) => {
      historyMock.calls.push(args);
      const page = typeof args[0] === "number" ? args[0] : 1;
      return {
        data: { orders: ordersMock.orders, pageInfo: ordersMock.pageInfo ? { ...ordersMock.pageInfo, page } : null },
        isLoading: false,
        isError: false,
        refetch: vi.fn(),
      };
    },
    useCustomerOrderDetailQuery: () => ({
      data: undefined,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    }),

    useCustomerOrderActionsQuery: () => ({       data: undefined,       isLoading: true,       isError: false,       refetch: vi.fn(),     }),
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

const renderAccount = (theme?: StorefrontTheme | null) =>
  render(
    <QueryWrapper>
      <StorefrontThemeProvider theme={theme ?? null} banners={[]}>
        <AccountPage />
      </StorefrontThemeProvider>
    </QueryWrapper>
  );

afterEach(cleanup);

describe("account page", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    ordersMock.orders = [];
    ordersMock.pageInfo = null;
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
    await screen.findByText(/12 Lê Lợi/);
    fireEvent.click(screen.getByRole("button", { name: "Sửa" }));

    fireEvent.click(screen.getByRole("button", { name: "Xóa tỉnh/phường" }));
    fireEvent.click(screen.getByRole("button", { name: "Lưu địa chỉ" }));

    expect(await screen.findByText("Vui lòng chọn tỉnh/thành.")).toBeTruthy();
    expect(screen.getByText("Vui lòng chọn phường/xã.")).toBeTruthy();
    expect(put).not.toHaveBeenCalled();
  });

  it("saves legacy address and addresses array payload", async () => {
    put.mockResolvedValue({ data: { data: {} } });
    renderAccount();
    fireEvent.click(screen.getByRole("button", { name: "Địa chỉ giao hàng" }));
    await screen.findByText(/12 Lê Lợi/);
    fireEvent.click(screen.getByRole("button", { name: "Sửa" }));
    fireEvent.click(screen.getByRole("button", { name: "Lưu địa chỉ" }));

    await waitFor(() => expect(put).toHaveBeenCalledWith("/customer/addresses", {
      address: {
        street: "12 Lê Lợi",
        city: "TP.HCM",
        ward: "Bến Thành",
        province_code: 79,
        ward_code: 26743,
      },
      addresses: [
        expect.objectContaining({
          id: expect.stringMatching(/^[0-9a-f-]{36}$/i),
          name: "Buyer",
          phone: "0901234567",
          street: "12 Lê Lợi",
          city: "TP.HCM",
          ward: "Bến Thành",
          province_code: 79,
          ward_code: 26743,
          is_default: true,
        }),
      ],
    }));
  });

  it("uses tenant palette tokens for account links, controls and search without filters", () => {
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
    expect(search.className).toContain("h-11");

    const submit = screen.getByRole("button", { name: "Tìm" });
    expect(submit.className).toContain("bg-tenant-primary");
    expect(submit.className).toContain("text-tenant-primary-foreground");
    expect(submit.className).not.toContain("text-white");
    expect(submit.className).toContain("h-11");

    const activeTab = screen.getByRole("button", { name: "Lịch sử đơn hàng" });
    expect(activeTab.className).toContain("bg-tenant-primary");
    expect(activeTab.className).toContain("text-tenant-primary-foreground");

    expect(screen.queryByRole("tablist", { name: "Trạng thái đơn hàng" })).toBeNull();
    expect(screen.queryAllByRole("tab")).toHaveLength(0);
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByRole("button", { name: "Bộ lọc" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Xóa bộ lọc" })).toBeNull();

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
    fireEvent.click(screen.getByRole("button", { name: "Thêm địa chỉ mới" }));
    expect(screen.getByRole("button", { name: "Lưu địa chỉ" }).className).toContain(
      "text-tenant-primary-foreground",
    );

    expect(container.innerHTML).not.toMatch(/\b(?:bg|text|border)-(?:slate|gray)-\d/);
    expect(container.innerHTML).not.toMatch(/\b(?:bg|text)-white\b/);
  });

  it("supports add, edit, default and delete for multiple recipient addresses", async () => {
    const first = {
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
    const second = {
      id: "22222222-2222-4222-8222-222222222222",
      name: "Bình",
      phone: "0902222222",
      street: "2 Hàm Nghi",
      city: "TP.HCM",
      ward: "Bến Thành",
      province_code: 79,
      ward_code: 26743,
      is_default: false,
    };
    get.mockResolvedValue({ data: { data: {}, meta: { addresses: [first, second] } } });
    put.mockResolvedValue({ data: { data: {} } });
    renderAccount();
    fireEvent.click(screen.getByRole("button", { name: "Địa chỉ giao hàng" }));
    expect(await screen.findByText("An")).toBeTruthy();
    expect(screen.getByText("Bình")).toBeTruthy();
    expect(screen.getByText("0902222222")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Thêm địa chỉ mới" }));
    fireEvent.change(screen.getByLabelText("Tên người nhận"), { target: { value: " Cường " } });
    fireEvent.change(screen.getByLabelText("Số điện thoại"), { target: { value: "090 333 4444" } });
    fireEvent.change(screen.getByLabelText("Địa chỉ chi tiết"), { target: { value: "34 Hai Bà Trưng" } });
    fireEvent.click(screen.getByRole("button", { name: "Chọn tỉnh/phường" }));
    fireEvent.click(screen.getByRole("button", { name: "Lưu địa chỉ" }));
    await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    const added = put.mock.calls[0][1] as { address: Record<string, unknown>; addresses: Array<Record<string, unknown>> };
    expect(added.address).toMatchObject({ street: "1 Lê Lợi" });
    expect(added.addresses).toHaveLength(3);
    expect(added.addresses[2]).toMatchObject({ name: "Cường", phone: "090 333 4444", is_default: false });
    expect(added.addresses[2].id).toMatch(/^[0-9a-f-]{36}$/i);
    await screen.findByText("Cường");

    const binhItem = screen.getByText("Bình").closest("li") as HTMLElement;
    fireEvent.click(within(binhItem).getByRole("button", { name: "Sửa" }));
    fireEvent.change(screen.getByLabelText("Tên người nhận"), { target: { value: "Bình Mới" } });
    fireEvent.change(screen.getByLabelText("Địa chỉ chi tiết"), { target: { value: "56 Nguyễn Du" } });
    fireEvent.click(screen.getByRole("button", { name: "Lưu địa chỉ" }));
    await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
    const edited = put.mock.calls[1][1] as { addresses: Array<Record<string, unknown>> };
    expect(edited.addresses).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: second.id, name: "Bình Mới", street: "56 Nguyễn Du", is_default: false }),
      ]),
    );
    await screen.findByText("Bình Mới");

    const editedItem = screen.getByText("Bình Mới").closest("li") as HTMLElement;
    fireEvent.click(within(editedItem).getByRole("button", { name: "Đặt mặc định" }));
    await waitFor(() => expect(put).toHaveBeenCalledTimes(3));
    const defaultPayload = put.mock.calls[2][1] as { address: Record<string, unknown>; addresses: Array<Record<string, unknown>> };
    expect(defaultPayload.address).toMatchObject({ street: "56 Nguyễn Du" });
    expect(defaultPayload.addresses.filter((item) => item.is_default === true)).toHaveLength(1);
    expect(defaultPayload.addresses.find((item) => item.id === second.id)?.is_default).toBe(true);

    const anItem = screen.getByText("An").closest("li") as HTMLElement;
    fireEvent.click(within(anItem).getByRole("button", { name: "Xóa" }));
    await waitFor(() => expect(put).toHaveBeenCalledTimes(4));
    const deletePayload = put.mock.calls[3][1] as { addresses: Array<Record<string, unknown>> };
    expect(deletePayload.addresses).toHaveLength(2);
    expect(deletePayload.addresses.some((item) => item.name === "An")).toBe(false);
  });

  it("searches orders by code, clears search, and has no status tabs or filters", async () => {
    renderAccount();
    historyMock.calls.length = 0;
    const lastCall = () => historyMock.calls[historyMock.calls.length - 1];

    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.queryAllByRole("tab")).toHaveLength(0);
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByRole("button", { name: "Bộ lọc" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Xóa bộ lọc" })).toBeNull();

    const search = screen.getByPlaceholderText("ORD-...");
    fireEvent.change(search, { target: { value: " ord-77 " } });
    expect(screen.getByRole("button", { name: "Xóa tìm kiếm" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tìm" }));
    await waitFor(() => expect(lastCall()?.slice(0, 4)).toEqual([1, true, "ORD-77", {}]));

    fireEvent.click(screen.getByRole("button", { name: "Xóa tìm kiếm" }));
    await waitFor(() => expect(lastCall()?.slice(0, 4)).toEqual([1, true, null, {}]));
    expect(search).toHaveProperty("value", "");
    expect(screen.queryByRole("button", { name: "Xóa tìm kiếm" })).toBeNull();
  });

  it("paginates all orders with icons and numbered page jumps, preserving filters", async () => {
    ordersMock.orders = [
      { id: 1, order_number: "ORD-1", status: "open", grand_total: 1000, created_at: "2026-12-18T10:00:00Z" },
    ];
    ordersMock.pageInfo = { page: 1, lastPage: 5, perPage: 1, total: 5 };
    renderAccount();
    const lastCall = () => historyMock.calls[historyMock.calls.length - 1];
    const pageButton = (name: string) =>
      within(screen.getByRole("navigation", { name: "Phân trang đơn hàng" })).getByRole("button", { name }) as HTMLButtonElement;

    expect(lastCall()?.slice(0, 4)).toEqual([1, true, null, {}]);
    expect(pageButton("Trang 1").getAttribute("aria-current")).toBe("page");
    expect(pageButton("Trang đầu").disabled).toBe(true);
    expect(pageButton("Trang trước").disabled).toBe(true);
    fireEvent.click(pageButton("Trang 2"));
    await waitFor(() => expect(lastCall()?.slice(0, 4)).toEqual([2, true, null, {}]));
    expect(pageButton("Trang 2").getAttribute("aria-current")).toBe("page");
    fireEvent.click(pageButton("Trang sau"));
    await waitFor(() => expect(lastCall()?.slice(0, 4)).toEqual([3, true, null, {}]));
    fireEvent.click(pageButton("Trang cuối"));
    await waitFor(() => expect(lastCall()?.slice(0, 4)).toEqual([5, true, null, {}]));
    expect(pageButton("Trang 5").getAttribute("aria-current")).toBe("page");
    expect(pageButton("Trang cuối").disabled).toBe(true);
    expect(pageButton("Trang sau").disabled).toBe(true);
    fireEvent.click(pageButton("Trang trước"));
    await waitFor(() => expect(lastCall()?.slice(0, 4)).toEqual([4, true, null, {}]));
    fireEvent.click(pageButton("Trang đầu"));
    await waitFor(() => expect(lastCall()?.slice(0, 4)).toEqual([1, true, null, {}]));
    expect(pageButton("Trang 1").getAttribute("aria-current")).toBe("page");
  });

  it("opens details before showing resume and paid-only receipt actions for matching orders", async () => {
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

    const detailButtons = screen.getAllByRole("button", { name: "Chi tiết" });
    expect(detailButtons).toHaveLength(2);
    expect(detailButtons[0].className).toContain("h-11");
    expect(detailButtons[0].className).toContain("bg-tenant-primary");
    expect(detailButtons[0].className).toContain("text-tenant-primary-foreground");
    expect(screen.queryByRole("button", { name: "Tiếp tục thanh toán" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Tải biên nhận A4" })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: "Xem chi tiết đơn ORD-42" }));
    const pendingDialog = await screen.findByRole("dialog");
    expect(within(pendingDialog).getByText("Mã đơn ORD-42")).toBeTruthy();
    expect(
      within(pendingDialog).getByRole("button", { name: "Tiếp tục thanh toán" }),
    ).toBeTruthy();
    expect(
      within(pendingDialog).queryByRole("button", { name: "Tải biên nhận A4" }),
    ).toBeNull();
    fireEvent.click(within(pendingDialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    fireEvent.click(detailButtons[1]);
    const paidDialog = await screen.findByRole("dialog");
    expect(
      within(paidDialog).getByRole("button", { name: "Tải biên nhận A4" }),
    ).toBeTruthy();
    expect(
      within(paidDialog).getByRole("button", { name: "Tải biên nhận K80" }),
    ).toBeTruthy();
    expect(
      within(paidDialog).queryByRole("button", { name: "Tiếp tục thanh toán" }),
    ).toBeNull();
  });

  it("applies a custom shop theme inside the order detail dialog portal", async () => {
    const shopTheme: StorefrontTheme = {
      primary: "#0f766e",
      accent: "#b45309",
      background: "#ecfdf5",
      surface: "#f0fdfa",
      foreground: "#134e4a",
    };
    ordersMock.orders = [
      {
        id: 42,
        order_number: "ORD-42",
        status: "open",
        financial_status: "paid",
        fulfillment_status: "delivered",
        payment_method: "banking",
        grand_total: 240000,
        created_at: "2026-12-18T10:00:00Z",
        items: [{ id: 1, product_name: "Trà", quantity: 1, total: 240000 }],
      },
    ];

    renderAccount(shopTheme);
    fireEvent.click(screen.getByRole("button", { name: "Chi tiết" }));
    const dialog = await screen.findByRole("dialog");

    expect(dialog.style.getPropertyValue("--tenant-primary")).toBe("#0f766e");
    expect(dialog.style.getPropertyValue("--tenant-primary-foreground")).toBe("#ffffff");
    expect(dialog.style.getPropertyValue("--tenant-surface")).toBe("#f0fdfa");
    expect(dialog.style.getPropertyValue("--tenant-foreground")).toBe("#134e4a");
    expect(dialog.className).toContain("[&_button.border:not(.border-red-200):not(.border-tenant-primary)]:border-tenant-primary/40");
    expect(dialog.className).toContain("[&>button]:border-tenant-primary/30");
    expect(dialog.className).toContain("hover:bg-tenant-primary/10");
    expect(within(dialog).getByRole("button", { name: "Tải biên nhận A4" })).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: "Tải biên nhận K80" })).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: "Close" })).toBeTruthy();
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

  it("preserves the emailed order through login and looks it up directly, independently of pagination", async () => {
    const auth = authMock as unknown as { customer: unknown };
    const original = auth.customer;
    const oldUrl = window.location.href;
    try {
      window.history.replaceState(null, "", "/account?order=ORD-OLD");
      auth.customer = null;
      const guest = renderAccount();
      expect(screen.getByText(/email đã dùng để đặt đơn/)).toBeTruthy();
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(get).not.toHaveBeenCalled();
      guest.unmount();
      auth.customer = original;
      ordersMock.orders = [{ id: 42, order_number: "ORD-OLD", payment_method: "banking", status: "cancelled", financial_status: "paid", grand_total: 50000, created_at: "2026-12-17T10:00:00Z", items: [] }];
      get.mockResolvedValue({ data: {data: null} });
      renderAccount();
      expect(historyMock.calls.at(-1)?.slice(0, 3)).toEqual([1, true, "ORD-OLD"]);
      expect(await screen.findByRole("dialog")).toBeTruthy();
      await waitFor(() => expect(get).toHaveBeenCalledWith("/customer/orders/ORD-OLD/cancellation-refund", {signal: expect.anything()}));
    } finally {
      auth.customer = original;
      window.history.replaceState(null, "", oldUrl);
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
