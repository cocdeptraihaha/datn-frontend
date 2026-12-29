import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import AdminOrdersPage from "@/app/(app)/admin/orders/page";

const navigation = vi.hoisted(() => ({
  search: "",
  pathname: "/admin/orders",
  push: vi.fn(),
  replace: vi.fn(),
}));
const accessState = vi.hoisted(() => ({ loading: false, tenantId: "tenant-1", switchingStoreId: null as string | null }));

vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ push: navigation.push, replace: navigation.replace }),
  useSearchParams: () => new URLSearchParams(navigation.search),
}));
vi.mock("next/link", async () => (await import("../../support/test-mocks")).createLinkMockModule());
vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get", "post", "put", "delete"], {
    tenantIdKey: true,
  }),
);
vi.mock("sonner", async () =>
  (await import("../../support/test-mocks")).createSonnerMockModule(["error", "success", "warning"]),
);
vi.mock("@/components/admin/AdminAccessProvider", async () =>
  (await import("../../support/test-mocks")).createAdminAccessMockModule(() => ({
    can: () => true,
    tenantId: accessState.tenantId,
    loading: accessState.loading,
    switchingStoreId: accessState.switchingStoreId,
  })),
);

let currentStatus = "open";

const makeOrder = (id: number) => ({
  id,
  order_number: `ORD-${id}`,
  customer_name: "Khách A",
  customer_phone: "0909000111",
  status: id === 11 ? currentStatus : "open",
  financial_status: "pending",
  fulfillment_status: "unfulfilled",
  payment_method: "cod",
  grand_total: 360000,
  subtotal: 360000,
  discount_total: 0,
  shipping_total: 0,
  created_at: "2026-12-01T00:00:00Z",
  shipping_address: { address: "12 Test", city: "TP.HCM" },
  allowed_actions: ["confirm", "complete", "record_cod_collection"],
  cod: null,
  invoices: [],
  refunds: [],
  returns: [],
  items: [
    {
      id: 1,
      product_name: "Áo",
      sku: "SKU-1",
      price: 360000,
      quantity: 1,
      total: 360000,
    },
  ],
});

const emptyAfterSales = { data: { data: [], meta: {} } };

const makeListRow = (id: number) => {
  const order = makeOrder(id);
  return {
    id: order.id,
    order_number: order.order_number,
    customer_name: order.customer_name,
    customer_phone: order.customer_phone,
    status: order.status,
    financial_status: order.financial_status,
    fulfillment_status: order.fulfillment_status,
    payment_method: order.payment_method,
    grand_total: order.grand_total,
    created_at: order.created_at,
  };
};

afterEach(cleanup);

beforeAll(async () => {
  await import("@/components/admin/OrderDetailDialog");
});

describe("AdminOrdersPage order links and action state", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    navigation.search = "";
    navigation.pathname = "/admin/orders";
    currentStatus = "open";
    accessState.loading = false;
    accessState.tenantId = "tenant-1";
    accessState.switchingStoreId = null;

    vi.mocked(api.get).mockImplementation(async (url: string, config?: unknown) => {
      const params = (config as { params?: { page?: number } } | undefined)?.params;
      if (url === "/admin/orders") {
        const page = Number(params?.page ?? 1);
        const row = makeListRow(page === 2 ? 12 : 11);
        return {
          data: {
            data: [row],
            meta: {
              current_page: page,
              last_page: 2,
              per_page: 15,
              total: 20,
              status_counts: {
                all: 1,
                open: currentStatus === "open" ? 1 : 0,
                confirmed: currentStatus === "confirmed" ? 1 : 0,
                completed: 0,
                cancelled: 0,
              },
            },
          },
        };
      }
      if (url === "/admin/invoices") {
        return { data: { data: [] } };
      }
      if (url === "/admin/after-sales") return emptyAfterSales;
      if (url.endsWith("/requests")) return emptyAfterSales;
      if (url.startsWith("/admin/orders/")) {
        const id = Number(url.split("/").pop());
        return { data: { data: makeOrder(id) } };
      }
      throw new Error(`Unexpected GET ${url}`);
    });
    vi.mocked(api.put).mockImplementation(async (url: string, payload: unknown) => {
      const body = payload as { status?: string; fulfillment_status?: string };
      if (url === "/admin/orders/11/status") {
        if (body.status) currentStatus = body.status;
        return { data: { data: { ...makeOrder(11), ...body } } };
      }
      throw new Error(`Unexpected PUT ${url}`);
    });
    vi.mocked(api.post).mockImplementation(async (url: string) => {
      if (url === "/admin/orders/11/cod/collection") {
        return { data: { data: makeOrder(11) } };
      }
      throw new Error(`Unexpected POST ${url}`);
    });
  });

  it("links each authoritative refund from the order list and dialog without mutation", async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/orders") return { data: { data: [{ ...makeListRow(11),
        refund_links: [{ id: 101, status: "pending" }, { id: 102, status: "approved" }],
        item_preview: { product_name: "Historic red shirt", variant_title: "SKU-RS", options_snapshot: { color: "Pink", size: "S" }, image_url: "https://media.example.invalid/cover.jpg" }, other_items_count: 2 }],
        meta: { current_page: 1, last_page: 1, per_page: 15, total: 1, status_counts: { all: 1 } } } };
      if (url === "/admin/orders/11") return { data: { data: { ...makeOrder(11),
        refunds: [{ id: 101, status: "pending", is_cancellation_refund: true }, { id: 102, status: "approved" }],
        items: [{ id: 1, product_name: "Demo shirt", image_url: "https://media.example.invalid/shirt.png", quantity: 1, price: 1000 }] } } };
      return emptyAfterSales;
    });
    render(<AdminOrdersPage />, { wrapper: QueryWrapper });
    const name = await screen.findByText("Historic red shirt");
    expect(screen.getByText("S - Pink")).toBeTruthy();
    expect(screen.getByText("và 2 sản phẩm khác")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Historic red shirt" }).getAttribute("src")).toBe("https://media.example.invalid/cover.jpg");
    expect(name.compareDocumentPosition(screen.getByRole("link", { name: "ORD-11" })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect((await screen.findByRole("link", { name: "Hoàn tiền #101" })).getAttribute("href")).toBe("/admin/payments/refunds?refund_id=101&tenant=tenant-1");
    expect(screen.getByRole("link", { name: "Hoàn tiền #102" }).getAttribute("href")).toBe("/admin/payments/refunds?refund_id=102&tenant=tenant-1");
    fireEvent.click(screen.getByRole("button", { name: "Xem & Xử lý" }));
    expect(await screen.findByRole("img", { name: "Demo shirt" })).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "Hoàn tiền #101" }).length).toBeGreaterThan(1);
    expect(screen.getByRole("link", { name: "Mở hồ sơ hoàn tiền #101" }).getAttribute("href")).toBe("/admin/payments/refunds?refund_id=101&tenant=tenant-1");
    expect(api.post).not.toHaveBeenCalled();
    expect(api.put).not.toHaveBeenCalled();
  });

  it("loads dashboard order status and COD remittance filters", async () => {
    navigation.search = "status=open&cod_pending_remittance=1";
    render(<AdminOrdersPage />, { wrapper: QueryWrapper });
    const toggle = await screen.findByRole("checkbox", { name: /COD/ });
    expect((toggle as HTMLInputElement).checked).toBe(true);
    await waitFor(() => expect(api.get).toHaveBeenCalledWith("/admin/orders", expect.objectContaining({params: { status: "open", cod_pending_remittance: 1 }})));
    fireEvent.click(toggle);
    await waitFor(() => expect(api.get).toHaveBeenCalledWith("/admin/orders", expect.objectContaining({params: { status: "open" }})));
    expect(navigation.replace).toHaveBeenCalledWith("/admin/orders?status=open", { scroll: false });
  });

  it("opens the exact order from the orderId deep link and removes only that query param on close", async () => {
    navigation.search = "orderId=42&page=3";

    const { rerender } = render(<AdminOrdersPage />, { wrapper: QueryWrapper });

    expect(await screen.findByText(/Đơn hàng ORD-42/)).toBeTruthy();
    expect(api.get).toHaveBeenCalledWith(
      "/admin/orders/42",
      expect.objectContaining({
        headers: { "X-Tenant-Id": "tenant-1" },
      }),
    );

    fireEvent.click(screen.getAllByRole("button", { name: "Đóng" })[0]);

    await waitFor(() =>
      expect(navigation.replace).toHaveBeenCalledWith("/admin/orders?page=3", {
        scroll: false,
      }),
    );

    navigation.search = "page=3";
    rerender(<AdminOrdersPage />);
    await waitFor(() => expect(screen.queryByText(/Đơn hàng ORD-42/)).toBeNull());
  });

  it("reuses the single detail query for an orderId deep link error and retries it", async () => {
    navigation.search = "orderId=404";
    let detailAttempts = 0;
    const emptyList = {
      data: {
        data: [],
        meta: {
          current_page: 1,
          last_page: 1,
          per_page: 15,
          total: 0,
          status_counts: {
            all: 0,
            open: 0,
            confirmed: 0,
            completed: 0,
            cancelled: 0,
          },
        },
      },
    };
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/orders") return emptyList;
      if (url === "/admin/invoices") return { data: { data: [] } };
      if (url === "/admin/after-sales") return emptyAfterSales;
      if (url.endsWith("/requests")) return emptyAfterSales;
      if (url === "/admin/orders/404") {
        detailAttempts += 1;
        if (detailAttempts === 1) throw { response: { status: 404 } };
        return { data: { data: makeOrder(404) } };
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    render(<AdminOrdersPage />, { wrapper: QueryWrapper });

    expect(await screen.findByText("Không tìm thấy đơn hàng.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Thử lại" }));

    await waitFor(() =>
      expect(
        vi
          .mocked(api.get)
          .mock.calls.filter(([url]) => url === "/admin/orders/404"),
      ).toHaveLength(2),
    );
    expect(await screen.findByText(/Đơn hàng ORD-404/)).toBeTruthy();
  });

  it("does not leak a selected row failure into the invalid orderId alert", async () => {
    navigation.search = "orderId=abc";
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/orders") {
        return {
          data: {
            data: [makeListRow(11)],
            meta: {
              current_page: 1,
              last_page: 1,
              per_page: 15,
              total: 1,
              status_counts: {
                all: 1,
                open: 1,
                confirmed: 0,
                completed: 0,
                cancelled: 0,
              },
            },
          },
        };
      }
      if (url === "/admin/invoices") return { data: { data: [] } };
      if (url === "/admin/after-sales") return emptyAfterSales;
      if (url.endsWith("/requests")) return emptyAfterSales;
      if (url === "/admin/orders/11") throw { response: { status: 500 } };
      throw new Error(`Unexpected GET ${url}`);
    });

    render(<AdminOrdersPage />, { wrapper: QueryWrapper });
    await screen.findByText("ORD-11");
    fireEvent.click(screen.getByRole("button", { name: "Xem & Xử lý" }));

    expect(await screen.findByText("Mã đơn hàng không hợp lệ.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Thử lại" })).toBeNull();
    expect(await screen.findByText(/Đơn hàng ORD-11/)).toBeTruthy();
    expect(
      vi.mocked(api.get).mock.calls.filter(([url]) => url === "/admin/orders/11"),
    ).toHaveLength(1);
  });

  it("keeps the detail loading state for a malformed orderId while access is loading", async () => {
    navigation.search = "orderId=abc";
    accessState.loading = true;

    render(<AdminOrdersPage />, { wrapper: QueryWrapper });

    expect(await screen.findByText("Đang tải chi tiết đơn hàng…")).toBeTruthy();
  });

  it("keeps the list page and filters intact after closing an opened row", async () => {
    render(<AdminOrdersPage />, { wrapper: QueryWrapper });
    await screen.findByText("ORD-11");

    const search = screen.getByPlaceholderText("Tìm theo mã đơn, người nhận, SĐT...");
    fireEvent.change(search, { target: { value: "12" } });
    await waitFor(() =>
      expect(
        vi
          .mocked(api.get)
          .mock.calls.filter(([url]) => url === "/admin/orders")
          .at(-1)?.[1],
      ).toMatchObject({ params: { search: "12" } }),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Trang sau" }).hasAttribute("disabled"),
      ).toBe(false),
    );
    fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));

    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith("/admin/orders", expect.objectContaining({
        params: { page: 2, search: "12" },
        headers: { "X-Tenant-Id": "tenant-1" },
      })),
    );
    await screen.findByText("ORD-12");
    const listCall = vi
      .mocked(api.get)
      .mock.calls.filter(([url]) => url === "/admin/orders")
      .at(-1);
    expect(listCall?.[1]).toMatchObject({ params: { page: 2, search: "12" } });

    fireEvent.click(screen.getByRole("button", { name: "Xem & Xử lý" }));
    expect(await screen.findByRole("heading", { name: /^Đơn hàng ORD-12$/, level: 1 })).toBeTruthy();

    fireEvent.click(screen.getAllByRole("button", { name: "Đóng" })[0]);
    await waitFor(() => expect(screen.queryByRole("heading", { name: /^Đơn hàng ORD-12$/, level: 1 })).toBeNull());

    expect((search as HTMLInputElement).value).toBe("12");
    expect(screen.getByText("ORD-12")).toBeTruthy();
    const afterCloseCall = vi
      .mocked(api.get)
      .mock.calls.filter(([url]) => url === "/admin/orders")
      .at(-1);
    expect(afterCloseCall?.[1]).toMatchObject({ params: { page: 2, search: "12" } });
  });

  it("keeps the confirmed state and locks conflicting actions while a status update is pending", async () => {
    const pendingUpdate = Promise.withResolvers<{ data: { data: unknown } }>();
    vi.mocked(api.put).mockReturnValue(pendingUpdate.promise);

    render(<AdminOrdersPage />, { wrapper: QueryWrapper });
    await screen.findByText("ORD-11");
    fireEvent.click(screen.getByRole("button", { name: "Xem & Xử lý" }));
    expect(await screen.findByText(/Đơn hàng ORD-11/)).toBeTruthy();
    await screen.findByRole("button", { name: "Xác nhận đơn" });

    fireEvent.click(screen.getByRole("button", { name: "Xác nhận đơn" }));
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "Xác nhận đơn" }).hasAttribute("disabled"),
      ).toBe(true),
    );
    expect(screen.getByRole("status").textContent).toContain("Đang lưu");
    expect(screen.queryByRole("button", { name: "Hoàn thành đơn" })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Đã thu tiền từ khách" }).hasAttribute("disabled"),
    ).toBe(true);

    fireEvent.click(screen.getByRole("button", { name: "Xác nhận đơn" }));

    fireEvent.change(
      screen.getByPlaceholderText("Tìm theo mã đơn, người nhận, SĐT..."),
      { target: { value: "abc" } },
    );

    expect(api.put).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Đơn hàng ORD-11/)).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Xác nhận đơn" }).hasAttribute("disabled"),
    ).toBe(true);

    currentStatus = "confirmed";
    pendingUpdate.resolve({ data: { data: makeOrder(11) } });

    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith("/admin/orders/11/status", {
        status: "confirmed",
      }),
    );
    await waitFor(() =>
      expect(screen.getAllByText("Đã xác nhận").length).toBeGreaterThan(0),
    );
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /Đã xác nhận/ }).textContent,
      ).toMatch(/1$/),
    );
    expect(screen.queryByRole("button", { name: "Xác nhận đơn" })).toBeNull();
    expect(screen.getByRole("button", { name: "Hoàn thành đơn" })).toBeTruthy();
    expect(screen.getByText(/Đơn hàng ORD-11/)).toBeTruthy();
  });

  it("uses the shared COD evidence dialog from the order list detail", async () => {
    render(<AdminOrdersPage />, { wrapper: QueryWrapper });
    await screen.findByText("ORD-11");
    fireEvent.click(screen.getByRole("button", { name: "Xem & Xử lý" }));
    expect(await screen.findByText(/Đơn hàng ORD-11/)).toBeTruthy();
    await screen.findByRole("button", { name: "Đã thu tiền từ khách" });

    fireEvent.click(screen.getByRole("button", { name: "Đã thu tiền từ khách" }));
    const dialog = await screen.findByRole("dialog");
    expect(
      (within(dialog).getByLabelText("Số tiền khách đã trả (VND)") as HTMLInputElement)
        .value,
    ).toBe("360.000");
    fireEvent.change(within(dialog).getByLabelText(/Mã\/biên nhận shipper/), {
      target: { value: "COURIER-7" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận" }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/admin/orders/11/cod/collection", {
        reference: "COURIER-7",
        amount_dong: 360000,
      }),
    );
  });

  it("refreshes dialog actions from each PUT response across a paid bank transfer without refetching", async () => {
    const initialOrder = {
      ...makeOrder(11),
      payment_method: "banking",
      financial_status: "paid",
      status: "open",
      fulfillment_status: "unfulfilled",
      allowed_actions: ["confirm"],
      cod: null,
    };
    const listResponse = {
      data: {
        data: [makeListRow(11)],
        meta: {
          current_page: 1,
          last_page: 1,
          per_page: 15,
          total: 1,
          status_counts: {
            all: 1,
            open: 1,
            confirmed: 0,
            completed: 0,
            cancelled: 0,
          },
        },
      },
    };
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/orders") return listResponse;
      if (url === "/admin/invoices") return { data: { data: [] } };
      if (url === "/admin/after-sales") return emptyAfterSales;
      if (url.endsWith("/requests")) return emptyAfterSales;
      if (url === "/admin/orders/11") return { data: { data: { ...initialOrder } } };
      throw new Error(`Unexpected GET ${url}`);
    });
    let refreshed = { ...initialOrder };
    vi.mocked(api.put).mockImplementation(async (url: string, payload: unknown) => {
      if (url !== "/admin/orders/11/status") throw new Error(`Unexpected PUT ${url}`);
      const body = payload as { status?: string; fulfillment_status?: string };
      if (body.status === "confirmed") {
        refreshed = { ...refreshed, status: "confirmed", allowed_actions: ["dispatch"] };
      } else if (body.fulfillment_status === "fulfilled") {
        refreshed = { ...refreshed, fulfillment_status: "fulfilled", allowed_actions: ["mark_delivered"] };
      } else if (body.fulfillment_status === "delivered") {
        refreshed = { ...refreshed, fulfillment_status: "delivered", allowed_actions: ["complete"] };
      } else if (body.status === "completed") {
        refreshed = { ...refreshed, status: "completed", allowed_actions: [] };
      } else {
        throw new Error(`Unexpected PUT payload ${JSON.stringify(body)}`);
      }
      return {
        data: {
          data: { ...refreshed },
          message: "Cập nhật trạng thái đơn hàng thành công.",
        },
      };
    });

    const clickEnabledAction = async (
      name: string,
      expectedPayload: Record<string, string>,
    ) => {
      const button = await waitFor(() => {
        const element = screen.getByRole("button", { name }) as HTMLButtonElement;
        expect(element.disabled).toBe(false);
        return element;
      });
      fireEvent.click(button);
      await waitFor(() =>
        expect(api.put).toHaveBeenCalledWith("/admin/orders/11/status", expectedPayload),
      );
    };

    render(<AdminOrdersPage />, { wrapper: QueryWrapper });
    await screen.findByText("ORD-11");
    fireEvent.click(screen.getByRole("button", { name: "Xem & Xử lý" }));
    expect(await screen.findByText(/Đơn hàng ORD-11/)).toBeTruthy();

    await clickEnabledAction("Xác nhận đơn", { status: "confirmed" });
    await clickEnabledAction("Bắt đầu giao hàng", { fulfillment_status: "fulfilled" });
    await clickEnabledAction("Xác nhận đã giao", { fulfillment_status: "delivered" });
    await clickEnabledAction("Hoàn thành đơn", { status: "completed" });

    await waitFor(() => {
      expect(screen.queryByRole("button", { name: "Xác nhận đơn" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Bắt đầu giao hàng" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Xác nhận đã giao" })).toBeNull();
      expect(screen.queryByRole("button", { name: "Hoàn thành đơn" })).toBeNull();
    });
    expect(api.put).toHaveBeenCalledTimes(4);
    expect(
      vi.mocked(api.get).mock.calls.filter(([url]) => url === "/admin/orders/11"),
    ).toHaveLength(1);
  });

  it("resyncs via GET and refreshes the list after a lost status response without retrying", async () => {
    const resync = Promise.withResolvers<{ data: { data: unknown } }>();
    let detailCalls = 0;
    const listResponse = { data: { data: [makeListRow(11)], meta: { current_page: 1, last_page: 1, per_page: 15, total: 1, status_counts: { all: 1, open: 1, confirmed: 0, completed: 0, cancelled: 0 } } } };
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/orders") return listResponse;
      if (url === "/admin/invoices") return { data: { data: [] } };
      if (url === "/admin/after-sales") return emptyAfterSales;
      if (url.endsWith("/requests")) return emptyAfterSales;
      if (url === "/admin/orders/11") {
        detailCalls += 1;
        return detailCalls === 1 ? { data: { data: makeOrder(11) } } : resync.promise;
      }
      throw new Error(`Unexpected GET ${url}`);
    });
    vi.mocked(api.put).mockRejectedValue(new Error("Network Error"));
    render(<AdminOrdersPage />, { wrapper: QueryWrapper });
    await screen.findByText("ORD-11");
    fireEvent.click(screen.getByRole("button", { name: "Xem & Xử lý" }));
    await screen.findByRole("button", { name: "Xác nhận đơn" });
    const listCallsBefore = vi.mocked(api.get).mock.calls.filter(([url]) => url === "/admin/orders").length;
    fireEvent.click(screen.getByRole("button", { name: "Xác nhận đơn" }));
    await waitFor(() => expect(detailCalls).toBe(2));
    expect(screen.getByRole("status").textContent).toContain("Đang lưu");
    expect(screen.getByRole("button", { name: "Đã thu tiền từ khách" }).hasAttribute("disabled")).toBe(true);
    expect(api.put).toHaveBeenCalledTimes(1);
    resync.resolve({ data: { data: { ...makeOrder(11), status: "confirmed", allowed_actions: ["dispatch"] } } });
    await waitFor(() => expect(screen.getByRole("button", { name: "Bắt đầu giao hàng" })).toBeTruthy());
    expect(screen.queryByRole("button", { name: "Xác nhận đơn" })).toBeNull();
    expect(api.put).toHaveBeenCalledTimes(1);
    const resyncCall = vi.mocked(api.get).mock.calls.filter(([url]) => url === "/admin/orders/11")[1];
    expect(resyncCall?.[1]).toMatchObject({ headers: { "X-Tenant-Id": "tenant-1" } });
    await waitFor(() => expect(vi.mocked(api.get).mock.calls.filter(([url]) => url === "/admin/orders").length).toBeGreaterThan(listCallsBefore));
  });

  it("closes a stale COD dialog and resyncs when collection was already recorded", async () => {
    let detailCalls = 0;
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/orders") return { data: { data: [makeListRow(11)], meta: { current_page: 1, last_page: 1, per_page: 15, total: 1, status_counts: { all: 1, open: 1, confirmed: 0, completed: 0, cancelled: 0 } } } };
      if (url === "/admin/invoices") return { data: { data: [] } };
      if (url === "/admin/after-sales") return emptyAfterSales;
      if (url.endsWith("/requests")) return emptyAfterSales;
      if (url === "/admin/orders/11") {
        detailCalls += 1;
        if (detailCalls === 1) return { data: { data: makeOrder(11) } };
        return { data: { data: { ...makeOrder(11), allowed_actions: ["record_cod_remittance"], cod: { collected_at: "2026-12-21T00:00:00Z", collected_dong: 360000, collection_reference: "COURIER-7", remitted_at: null, remitted_dong: null, remittance_reference: null, pending_remittance: true } } } };
      }
      throw new Error(`Unexpected GET ${url}`);
    });
    vi.mocked(api.post).mockRejectedValue({ response: { status: 422, data: { code: "already_collected", message: "Đơn này đã được ghi nhận khách đã trả tiền." } } });
    render(<AdminOrdersPage />, { wrapper: QueryWrapper });
    await screen.findByText("ORD-11");
    fireEvent.click(screen.getByRole("button", { name: "Xem & Xử lý" }));
    fireEvent.click(await screen.findByRole("button", { name: "Đã thu tiền từ khách" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(screen.queryByRole("button", { name: "Đã thu tiền từ khách" })).toBeNull());
    expect(screen.getByRole("button", { name: "Shop đã nhận tiền" })).toBeTruthy();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(detailCalls).toBe(2);
  });

  it("refreshes the active order drawer after successful paid cancellation", async () => {
    const initial = { ...makeOrder(11), financial_status: "paid", payment_method: "banking",
      allowed_actions: ["cancel"], merchant_cancellation: { allowed: true, refund_dong: 360000 } };
    const fresh = { ...initial, status: "cancelled", allowed_actions: [],
      refunds: [{ id: 8, amount_dong: 360000, status: "pending", is_cancellation_refund: true }] };
    let detailCalls = 0;
    navigation.search = "orderId=11";
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/orders") return { data: { data: [makeListRow(11)], meta: {
        current_page: 1, last_page: 1, per_page: 15, total: 1, status_counts: { all: 1 } } } };
      if (url === "/admin/orders/11") return { data: { data: ++detailCalls === 1 ? initial : fresh } };
      return emptyAfterSales;
    });
    vi.mocked(api.put).mockResolvedValue({ data: { data: { status: "cancelled", allowed_actions: [] } } });
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    try {
      render(<AdminOrdersPage />, { wrapper: QueryWrapper });
      fireEvent.click(await screen.findByRole("button", { name: /& l.p ho.n ti.n/i }));
      await waitFor(() => expect(detailCalls).toBe(2));
      expect(api.put).toHaveBeenCalledWith("/admin/orders/11/status", { status: "cancelled" });
      expect(api.put).toHaveBeenCalledTimes(1);
      expect(await screen.findByText(/Ngh\u0129a v\u1ee5 ho\u00e0n ti\u1ec1n do h\u1ee7y \u0111\u01a1n/i)).toBeTruthy();
    } finally {
      confirm.mockRestore();
    }
  });

  it("waits for the active shop list and never displays the previous shop refund links", async () => {
    let finishB: ((value: unknown) => void) | undefined;
    vi.mocked(api.get).mockImplementation(async (url, config) => {
      if (url !== "/admin/orders") return emptyAfterSales;
      if (config?.headers?.["X-Tenant-Id"] === "tenant-2") {
        return await new Promise<unknown>(resolve => { finishB = resolve; }) as never;
      }
      return { data: { data: [{ ...makeListRow(11), order_number: "ORDER-A", refund_links: [{ id: 101, status: "pending" }] }], meta: { total: 1 } } } as never;
    });
    const { rerender } = render(<AdminOrdersPage />, { wrapper: QueryWrapper });
    expect(await screen.findByText("ORDER-A")).toBeTruthy();
    accessState.switchingStoreId = "tenant-2";
    rerender(<AdminOrdersPage />);
    expect(screen.queryByText("ORDER-A")).toBeNull();
    accessState.tenantId = "tenant-2";
    accessState.switchingStoreId = null;
    rerender(<AdminOrdersPage />);
    expect(screen.queryByText("ORDER-A")).toBeNull();
    await waitFor(() => expect(finishB).toBeDefined());
    expect(screen.queryByText("ORDER-A")).toBeNull();
    finishB?.({ data: { data: [{ ...makeListRow(11), order_number: "ORDER-B", refund_links: [{ id: 102, status: "pending" }] }], meta: { total: 1 } } });
    expect(await screen.findByText("ORDER-B")).toBeTruthy();
    expect(screen.queryByText("ORDER-A")).toBeNull();
    expect(api.get).toHaveBeenCalledWith("/admin/orders", expect.objectContaining({ headers: { "X-Tenant-Id": "tenant-2" } }));
  });

});
