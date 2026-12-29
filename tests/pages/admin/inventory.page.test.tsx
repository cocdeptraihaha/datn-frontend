import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import AdminInventoryPage from "@/app/(app)/admin/inventory/page";

const { access, navigation } = vi.hoisted(() => ({
  navigation: { search: "", replace: vi.fn() },
  access: { tenantId: "shop-a", loading: false, can: (() => true) as (permission: string) => boolean },
}));
vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/inventory",
  useRouter: () => ({ replace: navigation.replace }),
  useSearchParams: () => new URLSearchParams(navigation.search),
}));
vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => access,
}));

vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get", "post", "put", "delete"], {
    tenantIdKey: true,
  }),
);
vi.mock("sonner", async () =>
  (await import("../../support/test-mocks")).createSonnerMockModule(["error", "success", "warning"]),
);

const level = {
  id: 11,
  location_id: 2,
  variant_id: 5,
  on_hand: 10,
  committed: 2,
  available: 8,
  incoming: 0,
  location: { id: 2, name: "Kho chính" },
  variant: { id: 5, sku: "SKU-5", product_id: 1 },
};

afterEach(cleanup);

beforeEach(() => {
  vi.resetAllMocks();
  navigation.search = "";
  access.tenantId = "shop-a";
  access.loading = false;
  access.can = () => true;
  vi.mocked(api.get).mockResolvedValue({
    data: { data: [level], meta: {} },
  });
});

const openAdjust = async () => {
  render(<AdminInventoryPage />, { wrapper: QueryWrapper });
  await screen.findByText("SKU-5");
  fireEvent.click(screen.getByRole("button", { name: "Điều chỉnh" }));
  return screen.findByText("Điều chỉnh tồn kho");
};

describe("admin inventory adjustment", () => {
  it("opens the dashboard low-stock subset and clears it", async () => {
    navigation.search = "low_stock=1";
    render(<AdminInventoryPage />, { wrapper: QueryWrapper });
    const toggle = await screen.findByRole("checkbox", { name: /10/ });
    expect((toggle as HTMLInputElement).checked).toBe(true);
    await waitFor(() => expect(api.get).toHaveBeenCalledWith("/admin/inventory/levels", expect.objectContaining({ params: { low_stock: "1" } })));
    fireEvent.click(toggle);
    await waitFor(() => expect(api.get).toHaveBeenCalledWith("/admin/inventory/levels", expect.objectContaining({ params: {} })));
    expect(navigation.replace).toHaveBeenCalledWith("/admin/inventory", { scroll: false });
  });

  it("requires a quantity before posting", async () => {
    await openAdjust();

    fireEvent.click(screen.getByRole("button", { name: "Xác nhận" }));

    expect(await screen.findByText("Vui lòng nhập số lượng hợp lệ.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("sends a negative signed quantity for a subtraction", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { data: { on_hand: 5, available: 3 } } });

    await openAdjust();
    fireEvent.change(screen.getByLabelText("Số lượng"), { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: /Trừ/ }));
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/admin/inventory/adjust", {
      location_id: 2,
      variant_id: 5,
      qty: -5,
      type: "on_hand",
      reason: "manual_adjustment",
    });
  });

  it("shows the maximum reducible quantity without submitting invalid stock", async () => {
    await openAdjust();
    fireEvent.change(screen.getByLabelText("Số lượng"), { target: { value: "9" } });
    fireEvent.click(screen.getByRole("button", { name: /Trừ/ }));
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận" }));

    expect(await screen.findByText("Có thể giảm tối đa 8 sản phẩm.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("keeps the modal and quantity after a 422", async () => {
    vi.mocked(api.post).mockRejectedValue({
      response: {
        status: 422,
        data: {
          message: "The given data was invalid.",
          errors: { qty: ["Số lượng vượt quá tồn kho."] },
        },
      },
    });

    await openAdjust();
    fireEvent.change(screen.getByLabelText("Số lượng"), { target: { value: "5" } });
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận" }));

    expect(await screen.findByText("Số lượng vượt quá tồn kho.")).toBeTruthy();
    expect((screen.getByLabelText("Số lượng") as HTMLInputElement).value).toBe("5");
  });
});

const historyPath = "/admin/inventory/movements";
const movement = {
  id: 91,
  variant_id: 5,
  location_id: 2,
  quantity_delta: -3,
  balance_before: 10,
  balance_after: 7,
  action_type: "order_fulfill",
  created_at: "2026-12-25T10:00:00+00:00",
  location: { id: 2, name: "Kho chính" },
  variant: { id: 5, sku: "SKU-5-HISTORY", product_id: 1, product_name: "Áo sơ mi" },
  reference: { kind: "after_sale_request", id: "123" },
};
type MovementResponse = {
  data: typeof movement[];
  meta: { current_page: number; last_page: number; per_page: number; total: number };
};

function historyFixture(handler: (config: { params?: Record<string, unknown>; headers?: Record<string, string> }) => MovementResponse | Promise<MovementResponse>) {
  vi.mocked(api.get).mockImplementation(async (url, config) => {
    if (url === historyPath) return { data: await handler(config as never) } as never;
    if (url === "/admin/inventory/levels") return { data: { data: [level], meta: {} } } as never;
    throw new Error("Unexpected route");
  });
}

const historyResponse = (page = 1, rows = [movement], total = 45): MovementResponse => ({
  data: rows,
  meta: { current_page: page, last_page: Math.max(1, Math.ceil(total / 20)), per_page: 20, total },
});

const openHistoryTab = async () => {
  await screen.findByText("SKU-5");
  fireEvent.click(screen.getByRole("tab", { name: "Lịch sử tồn kho" }));
};

describe("admin inventory movement history", () => {
  it("keeps history in the warehouse tab and shows the signed movement and balance", async () => {
    historyFixture((config) => historyResponse(Number(config.params?.page ?? 1)));
    render(<AdminInventoryPage />, { wrapper: QueryWrapper });
    await screen.findByText("SKU-5");
    expect(screen.getByRole("tab", { name: "Tồn kho hiện tại" }).getAttribute("aria-selected")).toBe("true");
    expect(vi.mocked(api.get).mock.calls.some(([url]) => url === historyPath)).toBe(false);
    await openHistoryTab();
    expect(await screen.findByText("Áo sơ mi")).toBeTruthy();
    expect(screen.getByText("SKU-5-HISTORY")).toBeTruthy();
    expect(screen.getByText("-3")).toBeTruthy();
    expect(screen.getByRole("cell", { name: "Xuất kho đơn hàng" })).toBeTruthy();
    expect(screen.getByText("Yêu cầu sau bán #123")).toBeTruthy();
    expect(screen.getByText(/17:00:00/)).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Lịch sử tồn kho" }).getAttribute("aria-selected")).toBe("true");
    expect(vi.mocked(api.get).mock.calls.find(([url]) => url === historyPath)?.[1]).toMatchObject({
      headers: { "X-Tenant-Id": "shop-a" },
      params: { page: 1, per_page: 20 },
    });
    expect(api.post).not.toHaveBeenCalled();
  });

  it("paginates, applies search/type/date filters, and resets page on filter", async () => {
    historyFixture((config) => historyResponse(Number(config.params?.page ?? 1)));
    render(<AdminInventoryPage />, { wrapper: QueryWrapper });
    await openHistoryTab();
    await screen.findByText("Áo sơ mi");
    fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    await waitFor(() => expect(vi.mocked(api.get).mock.calls.filter(([url]) => url === historyPath).at(-1)?.[1]).toMatchObject({ params: { page: 2 } }));
    await screen.findByText("Áo sơ mi");
    fireEvent.change(screen.getByLabelText("Tìm sản phẩm / SKU"), { target: { value: "sku-5" } });
    fireEvent.change(screen.getByLabelText("Loại biến động"), { target: { value: "order_fulfill" } });
    fireEvent.change(screen.getByLabelText("Từ ngày"), { target: { value: "2026-12-24" } });
    fireEvent.change(screen.getByLabelText("Đến ngày"), { target: { value: "2026-12-25" } });
    fireEvent.click(screen.getByRole("button", { name: "Áp dụng" }));
    await waitFor(() => expect(vi.mocked(api.get).mock.calls.filter(([url]) => url === historyPath).at(-1)?.[1]).toMatchObject({
      params: { page: 1, per_page: 20, search: "sku-5", action_type: "order_fulfill", from: "2026-12-24", to: "2026-12-25" },
      headers: { "X-Tenant-Id": "shop-a" },
    }));

    fireEvent.change(screen.getByLabelText("Đến ngày"), { target: { value: "2026-12-23" } });
    const previous = vi.mocked(api.get).mock.calls.filter(([url]) => url === historyPath).length;
    fireEvent.click(screen.getByRole("button", { name: "Áp dụng" }));
    expect(await screen.findByText("Ngày đến phải từ ngày bắt đầu trở đi.")).toBeTruthy();
    expect(vi.mocked(api.get).mock.calls.filter(([url]) => url === historyPath).length).toBe(previous);
    fireEvent.click(screen.getByRole("button", { name: "Xóa bộ lọc" }));
    await waitFor(() => expect(vi.mocked(api.get).mock.calls.filter(([url]) => url === historyPath).at(-1)?.[1]).toMatchObject({ params: { page: 1, per_page: 20 } }));
  });

  it("distinguishes empty history from network errors and supports a retry", async () => {
    let fail = true;
    historyFixture(() => {
      if (fail) throw new Error("network");
      return historyResponse(1, [], 0);
    });
    render(<AdminInventoryPage />, { wrapper: QueryWrapper });
    await openHistoryTab();
    expect(await screen.findByText("Không thể tải lịch sử tồn kho. Vui lòng thử lại.")).toBeTruthy();
    expect(screen.queryByText("Chưa có lịch sử tồn kho")).toBeNull();
    fail = false;
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));
    expect(await screen.findByText("Chưa có lịch sử tồn kho")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Tìm sản phẩm / SKU"), { target: { value: "missing" } });
    fireEvent.click(screen.getByRole("button", { name: "Áp dụng" }));
    expect(await screen.findByText("Không có biến động phù hợp bộ lọc")).toBeTruthy();
  });

  it("does not expose prior tenant rows or headers after switching shop", async () => {
    historyFixture((config) => {
      const name = config.headers?.["X-Tenant-Id"] === "shop-b" ? "Sản phẩm shop B" : "Sản phẩm shop A";
      return historyResponse(1, [{ ...movement, variant: { ...movement.variant, product_name: name } }], 1);
    });
    const { rerender } = render(<AdminInventoryPage />, { wrapper: QueryWrapper });
    await openHistoryTab();
    expect(await screen.findByText("Sản phẩm shop A")).toBeTruthy();
    access.tenantId = "shop-b";
    rerender(<AdminInventoryPage />);
    expect(await screen.findByText("Sản phẩm shop B")).toBeTruthy();
    expect(screen.queryByText("Sản phẩm shop A")).toBeNull();
    expect(vi.mocked(api.get).mock.calls.filter(([url]) => url === historyPath).at(-1)?.[1]).toMatchObject({
      headers: { "X-Tenant-Id": "shop-b" },
      params: { page: 1, per_page: 20 },
    });
  });

  it("does not fetch tenant history if the inventory permission is missing", async () => {
    access.can = () => false;
    historyFixture(() => historyResponse());
    render(<AdminInventoryPage />, { wrapper: QueryWrapper });
    await openHistoryTab();
    expect(await screen.findByText(/Bạn không có quyền xem lịch sử tồn kho/)).toBeTruthy();
    expect(vi.mocked(api.get).mock.calls.some(([url]) => url === historyPath)).toBe(false);
  });
});
