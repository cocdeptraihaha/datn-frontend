import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import AdminAfterSalesPage from "@/app/(app)/admin/after-sales/page";

const nav = vi.hoisted(() => ({ search: "" }));
const accessState = vi.hoisted(() => ({
  role: "owner" as string | null,
  tenantId: "shop-a" as string | null,
  loading: false,
  permissions: ["*"] as string[],
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(nav.search),
}));
vi.mock("next/link", async () =>
  (await import("../../support/test-mocks")).createLinkMockModule(),
);
vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule([
    "get",
    "post",
    "patch",
  ]),
);
vi.mock("sonner", async () =>
  (await import("../../support/test-mocks")).createSonnerMockModule([
    "success",
    "error",
  ]),
);
vi.mock("@/components/admin/AdminAccessProvider", async () =>
  (await import("../../support/test-mocks")).createPermissionsAccessMockModule(
    accessState,
  ),
);

const makeRequest = (overrides: Record<string, unknown> = {}) => ({
  id: 1,
  request_number: "YC-00001",
  order_id: 42,
  order_number: "ORD-42",
  customer_name: "Nguyễn A",
  customer_phone: "0909000111",
  type: "return_refund",
  status: "pending",
  reason_code: "defective",
  reason_note: null,
  amount_mode: "computed",
  requested_amount_dong: 100000,
  approved_amount_dong: null,
  selected_paid_total_dong: 100000,
  bank_account: {
    bank_name: "ACB",
    account_number: null,
    account_holder: null,
    masked_account_number: "****6789",
  },
  items: [
    {
      order_item_id: 11,
      variant_id: 21,
      product_name: "Áo thun",
      variant_title: "Đen – L",
      sku: "AT-L",
      quantity: 1,
      line_paid_dong: 100000,
      replacement: null,
      received_quantity: null,
      restock: false,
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
  ...overrides,
});

const listResponse = (rows: unknown[]) => ({
  data: {
    data: rows,
    meta: {
      current_page: 1,
      last_page: 1,
      per_page: 15,
      total: rows.length,
      status_counts: {
        all: rows.length,
        pending: rows.filter((r) => (r as { status: string }).status === "pending").length,
        waiting_receive: 0,
        processing: 0,
        completed: 0,
        closed: 0,
      },
    },
  },
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.mocked(api.get).mockReset();
  vi.mocked(api.post).mockReset();
});

beforeEach(() => {
  nav.search = "";
  accessState.role = "owner";
  accessState.tenantId = "shop-a";
  accessState.loading = false;
  accessState.permissions = ["*"];
});

describe("admin after-sales page", () => {
  it("loads the centralized list, filters with status_group and type, and searches", async () => {
    const rows = [
      makeRequest(),
      makeRequest({
        id: 2,
        request_number: "YC-00002",
        type: "exchange",
        status: "waiting_replacement_ship",
        amount_mode: null,
        requested_amount_dong: null,
        bank_account: null,
        allowed_actions: ["ship_replacement"],
      }),
    ];
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/after-sales") return listResponse(rows) as never;
      throw new Error(`Unexpected GET ${url}`);
    });

    render(<AdminAfterSalesPage />, { wrapper: QueryWrapper });

    expect(await screen.findByText("YC-00001")).toBeTruthy();
    expect(screen.getAllByText("Nguyễn A").length).toBeGreaterThan(0);
    expect(api.get).toHaveBeenCalledWith(
      "/admin/after-sales",
      expect.objectContaining({
        params: {},
        headers: { "X-Tenant-Id": "shop-a" },
      }),
    );

    fireEvent.click(screen.getByRole("button", { name: /Chờ nhận hàng/ }));
    await waitFor(() =>
      expect(
        vi.mocked(api.get).mock.calls.at(-1)?.[1],
      ).toMatchObject({ params: { status_group: "waiting_receive" } }),
    );

    fireEvent.change(screen.getByLabelText("Hình thức"), {
      target: { value: "exchange" },
    });
    await waitFor(() =>
      expect(vi.mocked(api.get).mock.calls.at(-1)?.[1]).toMatchObject({
        params: { status_group: "waiting_receive", type: "exchange" },
      }),
    );

    fireEvent.change(screen.getByLabelText("Tìm yêu cầu đổi trả hoàn tiền"), {
      target: { value: "ORD-42" },
    });
    await waitFor(() =>
      expect(vi.mocked(api.get).mock.calls.at(-1)?.[1]).toMatchObject({
        params: {
          status_group: "waiting_receive",
          type: "exchange",
          search: "ORD-42",
        },
      }),
    );
  });

  it("requires a rejection note and posts accept/reject decisions to the contract endpoint", async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/after-sales") return listResponse([makeRequest()]) as never;
      if (url === "/admin/after-sales/1") {
        return { data: { data: makeRequest() } } as never;
      }
      throw new Error(`Unexpected GET ${url}`);
    });
    vi.mocked(api.post).mockResolvedValue({
      data: { data: makeRequest({ status: "rejected" }) },
    } as never);

    render(<AdminAfterSalesPage />, { wrapper: QueryWrapper });
    await screen.findByText("YC-00001");
    fireEvent.click(screen.getByRole("button", { name: "Xem xét" }));

    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Từ chối" }));
    expect(
      await within(dialog).findByText("Vui lòng nhập lý do từ chối."),
    ).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText(/Lý do từ chối/), {
      target: { value: "  Ảnh không rõ  " },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Từ chối" }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/admin/after-sales/1/decision", {
        decision: "reject",
        note: "Ảnh không rõ",
      }),
    );
  });

  it("blocks decision UI for a staff member on a refund request but allows an exchange decision", async () => {
    accessState.role = "staff";
    accessState.permissions = ["returns.view", "returns.process", "returns.restock"];
    const refundRow = makeRequest();
    const exchangeRow = makeRequest({
      id: 2,
      request_number: "YC-00002",
      type: "exchange",
      allowed_actions: ["accept", "reject"],
    });
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/after-sales") {
        return listResponse([refundRow, exchangeRow]) as never;
      }
      if (url.startsWith("/admin/after-sales/")) {
        const id = url.endsWith("/2") ? exchangeRow : refundRow;
        return { data: { data: id } } as never;
      }
      throw new Error(`Unexpected GET ${url}`);
    });
    vi.mocked(api.post).mockResolvedValue({
      data: { data: exchangeRow },
    } as never);

    render(<AdminAfterSalesPage />, { wrapper: QueryWrapper });
    await screen.findByText("YC-00001");

    const refundRowEl = screen
      .getByText("YC-00001")
      .closest("tr") as HTMLTableRowElement;
    expect(within(refundRowEl).queryByRole("button", { name: "Xem xét" })).toBeNull();
    fireEvent.click(within(refundRowEl).getByRole("button", { name: "Chi tiết" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).queryByRole("button", { name: "Chấp nhận" })).toBeNull();
    expect(within(dialog).queryByRole("button", { name: "Từ chối" })).toBeNull();
    fireEvent.click(
      within(dialog).getAllByRole("button", { name: "Đóng" })[0],
    );

    const exchangeRowEl = screen
      .getByText("YC-00002")
      .closest("tr") as HTMLTableRowElement;
    fireEvent.click(within(exchangeRowEl).getByRole("button", { name: "Xem xét" }));
    const exchangeDialog = await screen.findByRole("dialog");
    fireEvent.click(within(exchangeDialog).getByRole("button", { name: "Chấp nhận" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/admin/after-sales/2/decision", {
        decision: "accept",
      }),
    );
  });

  it("inspects received items and requires a note when goods are not restocked", async () => {
    const row = makeRequest({
      id: 2,
      request_number: "YC-00002",
      type: "return_refund",
      status: "waiting_inspection",
      allowed_actions: ["inspect"],
    });
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/after-sales") return listResponse([row]) as never;
      if (url === "/admin/after-sales/2") return { data: { data: row } } as never;
      throw new Error(`Unexpected GET ${url}`);
    });
    vi.mocked(api.post).mockResolvedValue({
      data: { data: { ...row, status: "waiting_refund" } },
    } as never);

    render(<AdminAfterSalesPage />, { wrapper: QueryWrapper });
    await screen.findByText("YC-00002");
    fireEvent.click(screen.getByRole("button", { name: "Nhận hàng" }));

    const dialog = await screen.findByRole("dialog");
    const received = await within(dialog).findByLabelText(
      "SL nhận Áo thun (Đen – L)",
    );
    expect((received as HTMLInputElement).value).toBe("1");
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận nhận hàng" }));
    expect(
      await within(dialog).findByText(
        "Vui lòng ghi chú kiểm hàng khi số lượng nhận khác yêu cầu hoặc hàng không nhập lại kho.",
      ),
    ).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();

    fireEvent.click(within(dialog).getByLabelText("Nhập lại kho Áo thun (Đen – L)"));
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận nhận hàng" }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/admin/after-sales/2/inspect", {
        lines: [{ order_item_id: 11, received_quantity: 1, restock: true }],
      }),
    );
  });

  it("ships the replacement shipment and proposes conversion when requested", async () => {
    const row = makeRequest({
      id: 3,
      request_number: "YC-00003",
      type: "exchange",
      status: "waiting_replacement_ship",
      amount_mode: null,
      requested_amount_dong: null,
      bank_account: null,
      allowed_actions: ["ship_replacement", "propose_conversion"],
      items: [
        {
          order_item_id: 11,
          product_name: "Áo thun",
          variant_title: "Đen – L",
          quantity: 1,
          line_paid_dong: 100000,
          replacement: { id: 31, title: "Đen – XL", sku: "AT-XL", price_dong: 100000 },
        },
      ],
    });
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/after-sales") return listResponse([row]) as never;
      if (url === "/admin/after-sales/3") return { data: { data: row } } as never;
      throw new Error(`Unexpected GET ${url}`);
    });
    vi.mocked(api.post).mockResolvedValue({ data: { data: row } } as never);

    render(<AdminAfterSalesPage />, { wrapper: QueryWrapper });
    await screen.findByText("YC-00003");
    fireEvent.click(screen.getByRole("button", { name: "Gửi hàng" }));

    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Đơn vị vận chuyển"), {
      target: { value: "GHN" },
    });
    fireEvent.change(within(dialog).getByLabelText("Mã vận đơn"), {
      target: { value: "TRK-1" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận gửi hàng" }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/admin/after-sales/3/exchange/ship", {
        carrier: "GHN",
        tracking_number: "TRK-1",
      }),
    );
  });

  it("confirms replacement delivery for an exchange request", async () => {
    const row = makeRequest({
      id: 4,
      request_number: "YC-00004",
      type: "exchange",
      status: "replacement_shipping",
      amount_mode: null,
      requested_amount_dong: null,
      bank_account: null,
      allowed_actions: ["confirm_replacement_delivered"],
    });
    vi.mocked(api.get).mockResolvedValue(listResponse([row]) as never);
    vi.mocked(api.post).mockResolvedValue({ data: { data: row } } as never);
    vi.spyOn(window, "confirm").mockReturnValue(true);

    render(<AdminAfterSalesPage />, { wrapper: QueryWrapper });
    await screen.findByText("YC-00004");
    fireEvent.click(screen.getByRole("button", { name: "Hoàn tất" }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        "/admin/after-sales/4/exchange/delivered",
      ),
    );
  });

  it("filters by exact order_id from a query link and lets the owner clear that filter", async () => {
    nav.search = "order_id=42";
    vi.mocked(api.get).mockResolvedValue(listResponse([makeRequest()]) as never);

    render(<AdminAfterSalesPage />, { wrapper: QueryWrapper });
    await screen.findByText("YC-00001");

    expect(api.get).toHaveBeenCalledWith(
      "/admin/after-sales",
      expect.objectContaining({
        params: { order_id: "42" },
        headers: { "X-Tenant-Id": "shop-a" },
      }),
    );
    expect(screen.getByText("Đang lọc yêu cầu của đơn #42")).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Bỏ lọc đơn" }));
    await waitFor(() =>
      expect(vi.mocked(api.get).mock.calls.at(-1)?.[1]).toMatchObject({
        params: {},
      }),
    );
  });

  it("opens the review dialog with the title and customer context focused at the top, not the rejection textarea", async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/after-sales") return listResponse([makeRequest()]) as never;
      if (url === "/admin/after-sales/1") {
        return { data: { data: makeRequest() } } as never;
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    render(<AdminAfterSalesPage />, { wrapper: QueryWrapper });
    const trigger = await screen.findByRole("button", { name: "Xem xét" });
    trigger.focus();
    fireEvent.click(trigger);

    const dialog = await screen.findByRole("dialog");
    expect(document.activeElement).toBe(dialog);
    expect(dialog.scrollTop).toBe(0);
    const textarea = within(dialog).getByLabelText(/Lý do từ chối/);
    expect(document.activeElement).not.toBe(textarea);
    expect(within(dialog).getByText("Yêu cầu YC-00001")).toBeTruthy();
    expect(within(dialog).getByText("Khách hàng")).toBeTruthy();
    expect(within(dialog).getByText("Nguyễn A")).toBeTruthy();

    fireEvent.keyDown(window, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(document.activeElement).toBe(trigger);
  });

  it("renders one compact responsive row per request exposing request, amount, state and allowed action without duplicate controls", async () => {
    const rows = [
      makeRequest(),
      makeRequest({
        id: 2,
        request_number: "YC-00002",
        type: "exchange",
        status: "waiting_replacement_ship",
        requested_amount_dong: null,
        approved_amount_dong: null,
        amount_mode: null,
        bank_account: null,
        allowed_actions: ["ship_replacement"],
      }),
    ];
    vi.mocked(api.get).mockResolvedValue(listResponse(rows) as never);

    render(<AdminAfterSalesPage />, { wrapper: QueryWrapper });
    await screen.findByText("YC-00001");

    const firstRow = screen.getByTestId("after-sales-row-1");
    expect(firstRow.tagName).toBe("TR");
    expect(firstRow.className).toContain("grid");
    expect(firstRow.className).toContain("md:table-row");
    expect(firstRow.closest("table")?.className).toContain("md:table");
    expect(within(firstRow).getByText("YC-00001")).toBeTruthy();
    expect(within(firstRow).getByText(/100\.000/)).toBeTruthy();
    expect(within(firstRow).getByText("Chờ duyệt")).toBeTruthy();
    expect(within(firstRow).getAllByRole("button", { name: "Xem xét" })).toHaveLength(1);

    const secondRow = screen.getByTestId("after-sales-row-2");
    expect(within(secondRow).getAllByRole("button", { name: "Gửi hàng" })).toHaveLength(1);
    expect(screen.getAllByRole("button", { name: /Xem xét|Gửi hàng/ })).toHaveLength(2);
  });
});
