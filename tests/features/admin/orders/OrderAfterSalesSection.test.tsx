import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../../support/test-utils";
import OrderAfterSalesSection from "@/features/admin/orders/OrderAfterSalesSection";

const accessState = vi.hoisted(() => ({
  role: "owner" as string | null,
  tenantId: "shop-a" as string | null,
  loading: false,
  permissions: ["*"] as string[],
}));

vi.mock("@/components/admin/AdminAccessProvider", async () =>
  (await import("../../../support/test-mocks")).createPermissionsAccessMockModule(
    accessState,
  ),
);
vi.mock("next/link", async () =>
  (await import("../../../support/test-mocks")).createLinkMockModule(),
);
vi.mock("@/lib/api", async () =>
  (await import("../../../support/test-mocks")).createApiMockModule([
    "get",
    "post",
    "patch",
  ]),
);
vi.mock("sonner", async () =>
  (await import("../../../support/test-mocks")).createSonnerMockModule([
    "success",
    "error",
  ]),
);

const get = api.get as unknown as ReturnType<typeof vi.fn>;
const post = api.post as unknown as ReturnType<typeof vi.fn>;
const patch = api.patch as unknown as ReturnType<typeof vi.fn>;

const makeOrder = (overrides: Record<string, unknown> = {}) => ({
  id: 42,
  order_number: "ORD-42",
  status: "confirmed",
  financial_status: "paid",
  fulfillment_status: "delivered",
  payment_method: "cod",
  subtotal: 200000,
  shipping_total: 0,
  grand_total: 200000,
  created_at: "2026-12-20T08:00:00Z",
  shipping_address: { address: "12 Test", city: "TP.HCM" },
  items: [
    {
      id: 11,
      product_name: "Áo thun",
      variant_title: "Đen – L",
      sku: "AT-L",
      price: 100000,
      quantity: 2,
      total: 200000,
    },
  ],
  refunds: [],
  returns: [],
  ...overrides,
});

const makeRequest = (overrides: Record<string, unknown> = {}) => ({
  id: 1,
  request_number: "YC-00001",
  order_id: 42,
  order_number: "ORD-42",
  customer_name: "Nguyễn A",
  type: "return_refund",
  status: "pending",
  reason_code: "defective",
  amount_mode: "computed",
  requested_amount_dong: 200000,
  approved_amount_dong: null,
  selected_paid_total_dong: 200000,
  bank_account: {
    bank_name: "ACB",
    account_number: null,
    account_holder: null,
    masked_account_number: "****6789",
  },
  items: [
    {
      order_item_id: 11,
      product_name: "Áo thun",
      variant_title: "Đen – L",
      sku: "AT-L",
      quantity: 2,
      line_paid_dong: 200000,
    },
  ],
  evidence: [],
  allowed_actions: ["accept", "reject"],
  history: [
    {
      id: 1,
      event_type: "created",
      actor_type: "customer",
      to_status: "pending",
      created_at: "2026-12-23T01:00:00Z",
    },
  ],
  created_at: "2026-12-23T01:00:00Z",
  updated_at: "2026-12-23T01:00:00Z",
  ...overrides,
});

let afterSalesRows: Array<Record<string, unknown>> = [];
let legacyRows: Array<Record<string, unknown>> = [];

const installApi = () => {
  get.mockImplementation(async (url: string, config?: unknown) => {
    if (url === "/admin/after-sales") {
      return {
        data: {
          data: afterSalesRows,
          meta: { current_page: 1, last_page: 1, per_page: 100, total: afterSalesRows.length },
        },
      };
    }
    if (/^\/admin\/orders\/[^/]+\/requests$/.test(url)) {
      return { data: { data: legacyRows } };
    }
    if (/^\/admin\/after-sales\/[^/]+$/.test(url)) {
      const id = url.split("/").pop();
      const row = afterSalesRows.find((item) => String(item.id) === String(id));
      if (row) return { data: { data: row } };
      throw { response: { status: 404 } };
    }
    throw new Error(`Unexpected GET ${url} ${JSON.stringify(config ?? {})}`);
  });
  post.mockImplementation(async (url: string, body?: unknown) => {
    if (url === "/admin/after-sales/1/decision") {
      const payload = body as { decision: string };
      afterSalesRows = afterSalesRows.map((row) =>
        row.id === 1
          ? {
              ...row,
              status:
                payload.decision === "accept"
                  ? "waiting_customer_ship"
                  : "rejected",
              allowed_actions: [],
            }
          : row,
      );
      return { data: { data: afterSalesRows.find((row) => row.id === 1) } };
    }
    if (url.endsWith("/exchange/delivered")) {
      return { data: { data: {} } };
    }
    if (url.endsWith("/refund/start")) {
      return {
        data: {
          data: {
            ...afterSalesRows.find((row) => row.id === 2),
            status: "transferring",
            allowed_actions: ["confirm_refund", "report_refund_failure"],
          },
        },
      };
    }
    if (url === "/admin/orders/42/requests/71/decision") {
      return { data: { data: { id: 71, status: "approved" } } };
    }
    if (url.endsWith("/approve")) {
      return { data: { message: "Đã duyệt yêu cầu hoàn tiền." } };
    }
    throw new Error(`Unexpected POST ${url}`);
  });
  patch.mockResolvedValue({ data: { data: {} } } as never);
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.mocked(api.get).mockReset();
  vi.mocked(api.post).mockReset();
  vi.mocked(api.patch).mockReset();
});

beforeEach(() => {
  accessState.role = "owner";
  accessState.tenantId = "shop-a";
  accessState.loading = false;
  accessState.permissions = ["*"];
  afterSalesRows = [];
  legacyRows = [];
  installApi();
});

describe("shared order after-sales section", () => {
  it("queries by exact order_id, keeps only that order's rows and summarizes items, quantity, amount and progress", async () => {
    afterSalesRows = [
      makeRequest(),
      makeRequest({
        id: 9,
        request_number: "YC-00009",
        order_id: 99,
        order_number: "ORD-99",
        requested_amount_dong: 999000,
      }),
    ];

    render(
      <QueryWrapper>
        <OrderAfterSalesSection order={makeOrder()} />
      </QueryWrapper>,
    );

    expect(await screen.findByText("YC-00001")).toBeTruthy();
    expect(get).toHaveBeenCalledWith(
      "/admin/after-sales",
      expect.objectContaining({
        params: { order_id: 42, per_page: 100 },
        headers: { "X-Tenant-Id": "shop-a" },
      }),
    );
    const row = screen.getByTestId("order-after-sales-row-1");
    expect(within(row).getByText("Trả hàng và hoàn tiền")).toBeTruthy();
    expect(within(row).getByText("Chờ duyệt")).toBeTruthy();
    expect(within(row).getByText(/Áo thun \(Đen – L\) × 2/)).toBeTruthy();
    expect(within(row).getByText(/Tổng SL: 2/)).toBeTruthy();
    expect(within(row).getByText(/Yêu cầu hoàn:/)).toBeTruthy();
    expect(within(row).getByText(/200\.000/)).toBeTruthy();
    expect(within(row).getByText(/Tiến độ: Chờ duyệt/)).toBeTruthy();
    expect(within(row).getByText(/Tạo yêu cầu/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Mở trang đổi trả" }).getAttribute("href")).toBe(
      "/admin/after-sales?order_id=42",
    );
    expect(screen.queryByText("YC-00009")).toBeNull();
    expect(
      get.mock.calls.some(
        ([url, config]) =>
          url === "/admin/after-sales" &&
          (config as { params?: Record<string, unknown> })?.params?.search,
      ),
    ).toBe(false);
  });

  it("opens the review workflow directly for the request and refreshes the list after a decision", async () => {
    afterSalesRows = [makeRequest()];

    render(
      <QueryWrapper>
        <OrderAfterSalesSection order={makeOrder()} />
      </QueryWrapper>,
    );

    expect(await screen.findByTestId("order-after-sales-row-1")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Xem xét" }));

    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Yêu cầu YC-00001")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Chấp nhận" }));

    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/admin/after-sales/1/decision", {
        decision: "accept",
      }, { headers: { "X-Tenant-Id": "shop-a" } }),
    );
    await waitFor(() =>
      expect(
        get.mock.calls.filter(([url]) => url === "/admin/after-sales").length,
      ).toBeGreaterThanOrEqual(2),
    );
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(await screen.findByText("Chờ khách gửi hàng")).toBeTruthy();
  });

  it("respects permissions and explicit allowed_actions for staff", async () => {
    accessState.role = "staff";
    accessState.permissions = [
      "returns.view",
      "returns.process",
      "returns.restock",
      "orders.view",
    ];
    afterSalesRows = [
      makeRequest(),
      makeRequest({
        id: 2,
        request_number: "YC-00002",
        type: "exchange",
        status: "pending",
        requested_amount_dong: null,
        amount_mode: null,
        bank_account: null,
        allowed_actions: ["accept", "reject"],
      }),
      makeRequest({
        id: 3,
        request_number: "YC-00003",
        status: "pending",
        allowed_actions: [],
      }),
    ];

    render(
      <QueryWrapper>
        <OrderAfterSalesSection order={makeOrder()} />
      </QueryWrapper>,
    );

    const refundRow = await screen.findByTestId("order-after-sales-row-1");
    expect(within(refundRow).getByRole("button", { name: "Chi tiết" })).toBeTruthy();
    expect(within(refundRow).queryByRole("button", { name: "Xem xét" })).toBeNull();

    const blockedRow = screen.getByTestId("order-after-sales-row-3");
    expect(within(blockedRow).getByRole("button", { name: "Chi tiết" })).toBeTruthy();
    expect(within(blockedRow).queryByRole("button", { name: "Xem xét" })).toBeNull();

    const exchangeRow = screen.getByTestId("order-after-sales-row-2");
    fireEvent.click(within(exchangeRow).getByRole("button", { name: "Xem xét" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByRole("button", { name: "Chấp nhận" })).toBeTruthy();

    fireEvent.click(within(dialog).getAllByRole("button", { name: "Đóng" })[0]);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    fireEvent.click(within(refundRow).getByRole("button", { name: "Chi tiết" }));
    const readOnlyDialog = await screen.findByRole("dialog");
    expect(
      within(readOnlyDialog).queryByRole("button", { name: "Chấp nhận" }),
    ).toBeNull();
    expect(
      within(readOnlyDialog).queryByRole("button", { name: "Từ chối" }),
    ).toBeNull();
  });

  it("routes the next permitted action of each request to its matching dialog or confirmation endpoint", async () => {
    afterSalesRows = [
      makeRequest({
        id: 2,
        request_number: "YC-00002",
        status: "waiting_refund",
        approved_amount_dong: 200000,
        allowed_actions: ["start_refund"],
      }),
      makeRequest({
        id: 3,
        request_number: "YC-00003",
        status: "waiting_inspection",
        allowed_actions: ["inspect"],
      }),
      makeRequest({
        id: 4,
        request_number: "YC-00004",
        type: "exchange",
        status: "waiting_replacement_ship",
        requested_amount_dong: null,
        amount_mode: null,
        bank_account: null,
        allowed_actions: ["ship_replacement"],
      }),
      makeRequest({
        id: 5,
        request_number: "YC-00005",
        type: "exchange",
        status: "replacement_shipping",
        requested_amount_dong: null,
        amount_mode: null,
        bank_account: null,
        allowed_actions: ["confirm_replacement_delivered"],
      }),
    ];
    vi.spyOn(window, "confirm").mockReturnValue(true);

    render(
      <QueryWrapper>
        <OrderAfterSalesSection order={makeOrder()} />
      </QueryWrapper>,
    );

    await screen.findByTestId("order-after-sales-row-2");
    const rowFor = (id: number) => screen.getByTestId(`order-after-sales-row-${id}`);

    fireEvent.click(within(rowFor(2)).getByRole("button", { name: "Hoàn tiền" }));
    let dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Hoàn tiền YC-00002")).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: "Bắt đầu hoàn tiền" })).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Hủy" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    fireEvent.click(within(rowFor(3)).getByRole("button", { name: "Nhận hàng" }));
    dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Xác nhận nhận hàng trả về")).toBeTruthy();
    expect(within(dialog).getByLabelText("SL nhận Áo thun (Đen – L)")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Hủy" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    fireEvent.click(within(rowFor(4)).getByRole("button", { name: "Gửi hàng" }));
    dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Thông tin đổi hàng")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("button", { name: "Hủy" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    fireEvent.click(within(rowFor(5)).getByRole("button", { name: "Hoàn tất" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        "/admin/after-sales/5/exchange/delivered", undefined, { headers: { "X-Tenant-Id": "shop-a" } }),
    );
  });

  it("keeps legacy requests, unlinked refunds and old returns collapsed and actionable without duplicating linked refunds", async () => {
    afterSalesRows = [makeRequest()];
    legacyRows = [
      {
        id: 71,
        type: "return",
        status: "pending",
        reason: "Khách đổi size",
        items: [{ order_item_id: 11, quantity: 1 }],
        amount_dong: null,
        decision_note: null,
        created_at: "2026-12-20T10:00:00Z",
      },
    ];
    const order = makeOrder({
      refunds: [
        {
          id: 80,
          amount_dong: 50000,
          reason: "Hoàn đã gắn đổi trả",
          status: "approved",
          after_sale_request_id: 1,
          order_number: "ORD-42",
        },
        {
          id: 81,
          amount_dong: 30000,
          reason: "Hoàn thủ công",
          status: "pending",
          after_sale_request_id: null,
          order_number: "ORD-42",
        },
      ],
      returns: [{ id: 5, reason: "Lỗi kéo khóa", status: "approved" }],
    });

    render(
      <QueryWrapper>
        <OrderAfterSalesSection order={order} />
      </QueryWrapper>,
    );

    expect((await screen.findByTestId("pending-request-badge")).textContent).toContain(
      "1 chờ duyệt",
    );
    expect(screen.queryByText("Khách đổi size")).toBeNull();
    expect(screen.queryByText("Hoàn thủ công")).toBeNull();
    expect(screen.queryByText("Hoàn đã gắn đổi trả")).toBeNull();

    fireEvent.click(screen.getByTestId("legacy-order-panel-toggle"));

    expect(await screen.findByText("Khách đổi size")).toBeTruthy();
    expect(screen.queryByText("Hoàn đã gắn đổi trả")).toBeNull();
    expect(screen.getByText("Hoàn thủ công")).toBeTruthy();
    expect(screen.getByText("Lỗi kéo khóa")).toBeTruthy();

    const legacyItem = screen.getByText("Khách đổi size").closest("li") as HTMLElement;
    fireEvent.change(within(legacyItem).getByLabelText("Ghi chú quyết định"), {
      target: { value: "Đủ điều kiện" },
    });
    fireEvent.click(within(legacyItem).getByRole("button", { name: "Duyệt" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        "/admin/orders/42/requests/71/decision",
        { status: "approved", decision_note: "Đủ điều kiện" },
        { headers: { "X-Tenant-Id": "shop-a" } },
      ),
    );

    const legacyRefundRow = screen.getByTestId("refund-row-81");
    expect(within(legacyRefundRow).getByRole("button", { name: "Duyệt" })).toBeTruthy();
    expect(within(legacyRefundRow).getByRole("button", { name: "Từ chối" })).toBeTruthy();
    expect(screen.queryByTestId("refund-row-80")).toBeNull();
    expect(
      screen.queryByRole("link", { name: /Xem yêu cầu đổi trả/ }),
    ).toBeNull();

    fireEvent.click(within(legacyRefundRow).getByRole("button", { name: "Duyệt" }));
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith("/admin/refunds/81/approve", undefined, { headers: { "X-Tenant-Id": "shop-a" } }),
    );
  });

  it("hides an empty section and does not leak rows when order or tenant changes", async () => {
    const { container, rerender } = render(
      <QueryWrapper>
        <OrderAfterSalesSection order={makeOrder({ id: 43, order_number: "ORD-43" })} />
      </QueryWrapper>,
    );

    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        "/admin/after-sales",
        expect.objectContaining({ params: { order_id: 43, per_page: 100 } }),
      ),
    );
    expect(container.firstChild).toBeNull();

    afterSalesRows = [
      makeRequest({
        id: 11,
        request_number: "YC-00011",
        order_id: 44,
        order_number: "ORD-44",
      }),
    ];
    rerender(
      <QueryWrapper>
        <OrderAfterSalesSection order={makeOrder({ id: 44, order_number: "ORD-44" })} />
      </QueryWrapper>,
    );
    expect(await screen.findByText("YC-00011")).toBeTruthy();
    expect(get).toHaveBeenCalledWith(
      "/admin/after-sales",
      expect.objectContaining({ params: { order_id: 44, per_page: 100 } }),
    );

    afterSalesRows = [
      makeRequest({
        id: 12,
        request_number: "YC-00012",
        order_id: 45,
        order_number: "ORD-45",
      }),
    ];
    rerender(
      <QueryWrapper>
        <OrderAfterSalesSection order={makeOrder({ id: 45, order_number: "ORD-45" })} />
      </QueryWrapper>,
    );
    expect(await screen.findByText("YC-00012")).toBeTruthy();
    expect(screen.queryByText("YC-00011")).toBeNull();
    expect(get).toHaveBeenCalledWith(
      "/admin/after-sales",
      expect.objectContaining({ params: { order_id: 45, per_page: 100 } }),
    );

    accessState.tenantId = "shop-b";
    afterSalesRows = [
      makeRequest({
        id: 13,
        request_number: "YC-00013",
        order_id: 45,
        order_number: "ORD-45",
      }),
    ];
    rerender(
      <QueryWrapper>
        <OrderAfterSalesSection order={makeOrder({ id: 45, order_number: "ORD-45" })} />
      </QueryWrapper>,
    );

    expect(await screen.findByText("YC-00013")).toBeTruthy();
    expect(screen.queryByText("YC-00012")).toBeNull();
    await waitFor(() =>
      expect(get).toHaveBeenCalledWith(
        "/admin/after-sales",
        expect.objectContaining({
          params: { order_id: 45, per_page: 100 },
          headers: { "X-Tenant-Id": "shop-b" },
        }),
      ),
    );
  });
  it("opens a newly created cancellation refund automatically and preserves owner proof controls", async () => {
    const initial = makeOrder({ status: "confirmed", fulfillment_status: "unfulfilled", payment_method: "banking" });
    const view = render(<OrderAfterSalesSection order={initial} />, { wrapper: QueryWrapper });
    await waitFor(() => expect(get).toHaveBeenCalled());
    const cancelled = { ...initial, status: "cancelled", refunds: [{ id: 91, order_id: 42, order_number: "ORD-42", amount_dong: 200000, status: "pending", reason: "Hủy đơn đã thanh toán", is_cancellation_refund: true, is_sandbox: true }] };
    view.rerender(<OrderAfterSalesSection order={cancelled} />);
    const row = await screen.findByTestId("refund-row-91");
    expect(screen.getByTestId("legacy-order-panel-toggle").getAttribute("aria-expanded")).toBe("true");
    expect(within(row).getByText("Nghĩa vụ hoàn tiền do hủy đơn")).toBeTruthy();
    expect(within(row).getByRole("button", { name: "Duyệt" })).toBeTruthy();
    expect(within(row).queryByRole("button", { name: "Từ chối" })).toBeNull();
    fireEvent.click(screen.getByTestId("legacy-order-panel-toggle"));
    expect(screen.queryByTestId("refund-row-91")).toBeNull();
  });

});
