import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import customerApi from "@/lib/customerApi";
import { toast } from "sonner";
import { QueryWrapper } from "../../support/test-utils";
import AccountOrderDetail from "@/features/storefront/account/AccountOrderDetail";
import type { CustomerOrderActions } from "@/features/customer-orders/queries";
import type { AfterSalesEligibility, AfterSalesRequestRow } from "@/lib/afterSalesApi";

const { addMock, salesStatus } = vi.hoisted(() => ({ addMock: vi.fn(), salesStatus: { openForSales: true, suspended: false, notice: null as null | {code:string,message:string} } }));
vi.mock("@/components/storefront/useStorefrontSuspension", () => ({
  useStorefrontSuspension: () => salesStatus,
}));

vi.mock("@/lib/customerApi", () => ({
  default: { get: vi.fn(), post: vi.fn(), patch: vi.fn() },
}));
vi.mock("@/features/cart/queries", () => ({
  useAddCartItemMutation: () => ({ mutateAsync: addMock }),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const customerGet = customerApi.get as unknown as ReturnType<typeof vi.fn>;
const customerPost = customerApi.post as unknown as ReturnType<typeof vi.fn>;
const customerPatch = customerApi.patch as unknown as ReturnType<typeof vi.fn>;

const baseOrder = {
  id: 42,
  order_number: "ORD-42",
  status: "confirmed",
  financial_status: "paid",
  fulfillment_status: "delivered",
  payment_method: "banking",
  customer_name: "Nguyễn Văn A",
  customer_phone: "0909000111",
  subtotal: 300000,
  discount_total: 20000,
  shipping_total: 15000,
  grand_total: 295000,
  created_at: "2026-12-20T08:00:00Z",
  shipping_address: {
    address: "12 Lê Lợi",
    ward: "Bến Thành",
    district: "Quận 1",
    city: "TP.HCM",
  },
  items: [
    {
      id: 1,
      variant_id: 11,
      product_name: "Áo",
      variant_title: "Đỏ / M",
      sku: "AO-DM",
      price: 150000,
      quantity: 2,
      total: 300000,
      options_snapshot: { "Màu sắc": "Đỏ", "Kích thước": "M" },
      image_url: "https://media.example.invalid/historic-shirt.jpg",
    },
    {
      id: 2,
      variant_id: 22,
      product_name: "Quần",
      sku: "QUAN-L",
      price: 100000,
      quantity: 1,
      total: 100000,
    },
  ],
};

const baseEligibility: AfterSalesEligibility = {
  order: {
    id: 42,
    order_number: "ORD-42",
    status: "confirmed",
    financial_status: "paid",
    fulfillment_status: "delivered",
    delivered_at: "2026-12-20T08:00:00Z",
    paid_dong: 295000,
    refunded_dong: 0,
    held_refund_dong: 0,
    refundable_dong: 295000,
  },
  eligible: true,
  mode: "delivered",
  eligible_types: ["exchange", "return_refund", "refund_only"],
  eligible_until: "2026-12-27T08:00:00Z",
  blockers: [],
  items: [
    {
      order_item_id: 1,
      variant_id: 11,
      product_id: 1,
      product_name: "Áo",
      variant_title: "Đỏ / M",
      sku: "AO-DM",
      purchased_quantity: 2,
      eligible_quantity: 2,
      line_paid_dong: 300000,
      line_refund_cap_dong: 300000,
      replacement_variants: [
        {
          id: 13,
          sku: "AO-XM",
          title: "Xanh / M",
          price_dong: 150000,
          available_quantity: 2,
          options_summary: { "Màu sắc": "Xanh", "Kích thước": "M" },
        },
        {
          id: 12,
          sku: "AO-DL",
          title: "Đỏ / L",
          price_dong: 150000,
          available_quantity: 3,
          options_summary: { "Màu sắc": "Đỏ", "Kích thước": "L" },
        },
      ],
    },
    {
      order_item_id: 2,
      variant_id: 22,
      product_id: 2,
      product_name: "Quần",
      sku: "QUAN-L",
      purchased_quantity: 1,
      eligible_quantity: 1,
      line_paid_dong: 100000,
      line_refund_cap_dong: 100000,
      replacement_variants: [],
    },
  ],
  reason_codes: {
    exchange: ["size_mismatch", "wrong_item", "defective", "other"],
    return_refund: ["defective", "wrong_item", "not_as_described", "other"],
    refund_only: ["missing_item", "defective", "not_as_described", "other"],
  },
};

const baseAddresses = [
  {
    id: "addr-1",
    name: "Nguyễn Văn A",
    phone: "0909000111",
    street: "12 Lê Lợi",
    city: "TP.HCM",
    ward: "Bến Thành",
    province_code: 79,
    ward_code: 26743,
    is_default: true,
  },
];

const baseRequests: AfterSalesRequestRow[] = [
  {
    id: 7,
    request_number: "YC-00007",
    type: "return_refund",
    status: "pending",
    reason_code: "defective",
    reason_note: null,
    amount_mode: "computed",
    requested_amount_dong: 150000,
    selected_paid_total_dong: 150000,
    items: [
      {
        id: 1,
        order_item_id: 1,
        product_name: "Áo",
        variant_title: "Đỏ / M",
        quantity: 1,
        line_paid_dong: 150000,
      },
    ],
    allowed_actions: ["cancel", "update_bank_account"],
    history: [],
    evidence: [],
    created_at: "2026-12-20T10:00:00Z",
  },
  {
    id: 8,
    request_number: "YC-00008",
    type: "refund_only",
    status: "waiting_refund",
    reason_code: "defective",
    requested_amount_dong: 50000,
    approved_amount_dong: 50000,
    items: [
      {
        order_item_id: 2,
        product_name: "Quần",
        quantity: 1,
        line_paid_dong: 100000,
      },
    ],
    bank_account: {
      bank_name: "ACB",
      account_number: "0123456789",
      account_holder: "NGUYEN VAN A",
      masked_account_number: "****789",
    },
    return_address: {
      name: "Shop",
      address: "1 Nguyễn Trãi",
      store_name: "Nếp Nhà",
    },
    return_carrier: "GHN",
    return_tracking_number: "GHN-123",
    decision_note: "Đồng ý",
    allowed_actions: ["update_bank_account"],
    history: [
      {
        id: 1,
        event_type: "created",
        to_status: "pending",
        note: null,
        created_at: "2026-12-20T09:00:00Z",
      },
      {
        id: 2,
        event_type: "goods_received",
        to_status: "waiting_refund",
        note: "Đã nhận hàng",
        created_at: "2026-12-21T09:00:00Z",
      },
    ],
    created_at: "2026-12-20T09:00:00Z",
  },
  {
    id: 9,
    request_number: "YC-00009",
    type: "refund_only",
    status: "transferring",
    reason_code: "missing_item",
    requested_amount_dong: 40000,
    items: [{ order_item_id: 2, product_name: "Quần", quantity: 1 }],
    allowed_actions: [],
    history: [],
    created_at: "2026-12-19T09:00:00Z",
  },
  {
    id: 10,
    request_number: "YC-00010",
    type: "exchange",
    status: "waiting_customer_ship",
    reason_code: "size_mismatch",
    items: [
      {
        order_item_id: 1,
        product_name: "Áo",
        variant_title: "Đỏ / M",
        quantity: 1,
      },
    ],
    allowed_actions: ["cancel", "update_return_shipment"],
    history: [],
    created_at: "2026-12-18T09:00:00Z",
  },
];

const baseActions = {
  can_cancel: true,
  can_request_return: true,
  can_request_refund: true,
  refundable_dong: 295000,
  requests: [],
  returns: [],
  refunds: [],
  returnable_items: [
    { order_item_id: 1, quantity: 2 },
    { order_item_id: 2, quantity: 1 },
  ],
};

const mockQueries = (input?: {
  actions?: unknown;
  eligibility?: AfterSalesEligibility;
  requests?: AfterSalesRequestRow[];
  requestsFactory?: () => AfterSalesRequestRow[];
  addresses?: Array<Record<string, unknown>>;
}) => {
  const actions = input?.actions ?? baseActions;
  const eligibility = input?.eligibility ?? baseEligibility;
  const requests = input?.requests ?? baseRequests;
  const requestsFactory = input?.requestsFactory;
  const currentRequests = () => (requestsFactory ? requestsFactory() : requests);
  const addresses = input?.addresses ?? baseAddresses;
  customerGet.mockImplementation(async (url: string) => {
    if (url === "/customer/orders/ORD-42/actions") {
      return { data: { data: actions } };
    }
    if (url === "/customer/orders/ORD-42") {
      return { data: { data: baseOrder } };
    }
    if (url === "/customer/orders/ORD-42/after-sales/eligibility") {
      return { data: { data: eligibility } };
    }
    if (url === "/customer/addresses") {
      return { data: { data: {}, meta: { addresses } } };
    }
    if (url === "/customer/after-sales") {
      return { data: { data: currentRequests() } };
    }
    const detailMatch = /^\/customer\/after-sales\/(\d+)$/.exec(url);
    if (detailMatch) {
      const found =
        currentRequests().find((row) => String(row.id) === detailMatch[1]) ??
        null;
      return { data: { data: found } };
    }
    if (/^\/customer\/after-sales\/evidence\/\d+$/.test(url)) {
      return { data: new Blob(["x"], { type: "image/png" }) };
    }
    throw new Error(`Unexpected GET ${url}`);
  });
};

const renderDetail = () =>
  render(
    <QueryWrapper>
      <AccountOrderDetail order={baseOrder} />
    </QueryWrapper>,
  );

const openForm = async () => {
  fireEvent.click(
    await screen.findByRole("button", { name: "Đổi trả / Hoàn tiền" }),
  );
  return screen.findByRole("heading", {
    level: 4,
    name: "Đổi trả / Hoàn tiền",
  });
};

const fillBankAndConfirm = () => {
  fireEvent.change(screen.getByLabelText("Ngân hàng"), {
    target: { value: "ACB" },
  });
  fireEvent.change(screen.getByLabelText("Số tài khoản"), {
    target: { value: "123456789" },
  });
  fireEvent.change(screen.getByLabelText("Tên chủ tài khoản"), {
    target: { value: "NGUYEN VAN A" },
  });
  fireEvent.click(screen.getByRole("checkbox", { name: /Tôi xác nhận/ }));
};

afterEach(cleanup);

describe("customer order detail", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    salesStatus.openForSales = true;
    salesStatus.suspended = false;
    salesStatus.notice = null;
    mockQueries();
    URL.createObjectURL = vi.fn(() => "blob:mock");
    URL.revokeObjectURL = vi.fn();
  });

  it("shows shipment progress, snapshot lines, address, payment and totals", async () => {
    const { container } = renderDetail();

    await screen.findByText("Tiến trình giao hàng");
    expect(screen.getByText("M - Đỏ")).toBeTruthy();
    expect(screen.getByRole("img", { name: "Áo" }).getAttribute("src")).toBe("https://media.example.invalid/historic-shirt.jpg");
    expect(screen.getByRole("img", { name: "Chưa có ảnh: Quần" })).toBeTruthy();
    expect(screen.queryByText(/SKU/)).toBeNull();
    expect(screen.getByText(/2 × 150\.000/)).toBeTruthy();
    expect(
      screen.getByText("12 Lê Lợi, Bến Thành, Quận 1, TP.HCM"),
    ).toBeTruthy();
    expect(screen.getByText("Nguyễn Văn A")).toBeTruthy();
    expect(screen.getByText("VietQR")).toBeTruthy();
    expect(screen.getByText("Tạm tính")).toBeTruthy();
    expect(screen.getByText(/−20\.000/)).toBeTruthy();
    const totalsSection = screen
      .getByRole("heading", { name: "Chi tiết thanh toán" })
      .closest("section") as HTMLElement;
    expect(within(totalsSection).getByText(/295\.000/)).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "Giao hàng & thanh toán" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "Sản phẩm đã đặt" }),
    ).toBeTruthy();
    expect(container.querySelector('[aria-current="step"]')?.textContent).toBe(
      "Đã giao",
    );
    expect(screen.queryByText(/Trạng thái hiện tại/)).toBeNull();
  });

  it("opens the after-sales form from a single button and loads eligibility and addresses", async () => {
    renderDetail();
    await openForm();
    expect(customerGet).toHaveBeenCalledWith(
      "/customer/orders/ORD-42/after-sales/eligibility",
      expect.objectContaining({ signal: expect.anything() }),
    );
    expect(customerGet).toHaveBeenCalledWith(
      "/customer/addresses",
      expect.objectContaining({ signal: expect.anything() }),
    );
    expect(screen.getByRole("radio", { name: "Đổi hàng" })).toBeTruthy();
    expect(
      screen.getByRole("radio", { name: "Trả hàng và hoàn tiền" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("radio", { name: "Hoàn tiền không cần trả hàng" }),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Yêu cầu trả hàng" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Yêu cầu hoàn tiền" })).toBeNull();
  });

  it("tracks requests with status restrictions, rejection reason and timeline", async () => {
    renderDetail();

    await screen.findByText("Yêu cầu YC-00007");
    expect(screen.getByText("Yêu cầu YC-00008")).toBeTruthy();
    expect(screen.getAllByText("Chờ duyệt").length).toBeGreaterThan(0);
    expect(screen.getByText("Chờ hoàn tiền")).toBeTruthy();
    expect(screen.getByText("Đang chuyển tiền")).toBeTruthy();
    expect(screen.getByText("Chờ khách gửi hàng")).toBeTruthy();
    expect(screen.getAllByText(/Số tiền yêu cầu/).length).toBeGreaterThan(0);
    expect(customerGet).toHaveBeenCalledWith(
      "/customer/after-sales",
      expect.objectContaining({
        params: { order_number: "ORD-42", per_page: 50 },
        signal: expect.anything(),
      }),
    );

    const pendingCard = screen
      .getByText("Yêu cầu YC-00007")
      .closest("li") as HTMLElement;
    expect(
      within(pendingCard).getByRole("button", { name: "Hủy yêu cầu" }),
    ).toBeTruthy();

    const awaitingCard = screen
      .getByText("Yêu cầu YC-00008")
      .closest("li") as HTMLElement;
    expect(
      within(awaitingCard).queryByRole("button", { name: "Hủy yêu cầu" }),
    ).toBeNull();
    expect(
      within(awaitingCard).getByRole("button", { name: "Sửa tài khoản" }),
    ).toBeTruthy();
    expect(within(awaitingCard).getByText("Quần × 1")).toBeTruthy();
    expect(within(awaitingCard).getByText(/100\.000/)).toBeTruthy();
    expect(within(awaitingCard).getByText(/Số tiền yêu cầu:/)).toBeTruthy();
    expect(within(awaitingCard).getByText(/Số tiền được duyệt:/)).toBeTruthy();
    expect(
      within(awaitingCard).getByText("Chờ chủ shop hoàn tiền."),
    ).toBeTruthy();
    expect(
      within(pendingCard).getByText("Chờ shop duyệt yêu cầu."),
    ).toBeTruthy();

    const transferringCard = screen
      .getByText("Yêu cầu YC-00009")
      .closest("li") as HTMLElement;
    expect(
      within(transferringCard).queryByRole("button", { name: "Hủy yêu cầu" }),
    ).toBeNull();
    expect(
      within(transferringCard).queryByRole("button", { name: "Sửa tài khoản" }),
    ).toBeNull();
    expect(
      within(transferringCard).getByText(
        "Chờ chủ shop xác nhận đã chuyển tiền.",
      ),
    ).toBeTruthy();

    fireEvent.click(
      within(awaitingCard).getByRole("button", { name: "Xem chi tiết" }),
    );
    expect(await screen.findByText("Lịch sử xử lý")).toBeTruthy();
    expect(screen.getByText("Shop đã nhận hàng")).toBeTruthy();
    expect(screen.getByText("Đã nhận hàng")).toBeTruthy();
    expect(
      screen.getByText(/Địa chỉ trả hàng: Nếp Nhà – Shop – 1 Nguyễn Trãi/),
    ).toBeTruthy();
    expect(screen.getByText("Mã vận đơn: GHN-123")).toBeTruthy();
    expect(screen.getByText("Ghi chú quyết định: Đồng ý")).toBeTruthy();
    await waitFor(() =>
      expect(customerGet).toHaveBeenCalledWith(
        "/customer/after-sales/8",
        expect.objectContaining({ signal: expect.anything() }),
      ),
    );
  });

  it("cancels a request only after confirmation", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValueOnce(false);
    customerPost.mockResolvedValue({ data: { data: { id: 7 } } });
    renderDetail();

    await screen.findByText("Yêu cầu YC-00007");
    fireEvent.click(
      screen.getAllByRole("button", { name: "Hủy yêu cầu" })[0],
    );
    expect(confirmSpy).toHaveBeenCalledWith(expect.stringContaining("YC-00007"));
    expect(customerPost).not.toHaveBeenCalled();

    confirmSpy.mockReturnValueOnce(true);
    fireEvent.click(screen.getAllByRole("button", { name: "Hủy yêu cầu" })[0]);
    await waitFor(() =>
      expect(customerPost).toHaveBeenCalledWith(
        "/customer/after-sales/7/cancel",
      ),
    );
  });

  it("updates the refund bank account after confirmation", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValueOnce(false);
    customerPatch.mockResolvedValue({ data: { data: { id: 8 } } });
    renderDetail();

    await screen.findByText("Yêu cầu YC-00008");
    const awaitingCard = screen
      .getByText("Yêu cầu YC-00008")
      .closest("li") as HTMLElement;
    fireEvent.click(
      within(awaitingCard).getByRole("button", { name: "Sửa tài khoản" }),
    );
    expect(screen.getByText(/Tài khoản hiện tại: ACB/)).toBeTruthy();
    expect(screen.getByText(/\*\*\*\*789/)).toBeTruthy();
    expect(screen.queryByText(/0123456789/)).toBeNull();
    expect(screen.getByLabelText("Số tài khoản mới").getAttribute("value")).toBe(
      "",
    );
    fireEvent.change(screen.getByLabelText("Số tài khoản mới"), {
      target: { value: "987654321" },
    });
    fireEvent.change(screen.getByLabelText("Tên chủ tài khoản"), {
      target: { value: "NGUYEN VAN B" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Lưu tài khoản" }));
    expect(confirmSpy).toHaveBeenCalledWith(
      expect.stringContaining("cập nhật tài khoản nhận tiền"),
    );
    expect(customerPatch).not.toHaveBeenCalled();

    confirmSpy.mockReturnValueOnce(true);
    fireEvent.click(screen.getByRole("button", { name: "Lưu tài khoản" }));
    await waitFor(() =>
      expect(customerPatch).toHaveBeenCalledWith(
        "/customer/after-sales/8/bank-account",
        {
          bank_name: "ACB",
          bank_account_number: "987654321",
          bank_account_holder: "NGUYEN VAN B",
          confirmed: true,
        },
      ),
    );
  });

  it("updates return shipment details when the customer can ship back", async () => {
    mockQueries({
      requests: [
        {
          id: 11,
          request_number: "YC-00011",
          type: "exchange",
          status: "waiting_customer_ship",
          reason_code: "size_mismatch",
          items: [{ order_item_id: 1, product_name: "Áo", quantity: 1 }],
          return_address: {
            name: "Kho shop",
            address: "1 Nguyễn Trãi",
            store_name: "Nếp Nhà",
          },
          allowed_actions: ["update_return_shipment"],
          created_at: "2026-12-20T10:00:00Z",
        },
      ],
    });
    customerPatch.mockResolvedValue({ data: { data: { id: 11 } } });
    renderDetail();

    await screen.findByText("Yêu cầu YC-00011");
    fireEvent.click(screen.getByRole("button", { name: "Xem chi tiết" }));
    fireEvent.change(screen.getByLabelText("Đơn vị vận chuyển"), {
      target: { value: "Viettel Post" },
    });
    fireEvent.change(screen.getByLabelText("Mã vận đơn trả hàng"), {
      target: { value: "VTP-999" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Cập nhật vận đơn" }));

    await waitFor(() =>
      expect(customerPatch).toHaveBeenCalledWith(
        "/customer/after-sales/11/return-shipment",
        { carrier: "Viettel Post", tracking_number: "VTP-999" },
      ),
    );
  });

  it.each([true, false])("responds to a merchant conversion proposal (accept=%s)", async accept => {
    mockQueries({
      requests: [
        {
          id: 12,
          request_number: "YC-00012",
          type: "exchange",
          status: "waiting_replacement_ship",
          reason_code: "size_mismatch",
          items: [{ order_item_id: 1, product_name: "Áo", quantity: 1 }],
          conversion: {
            status: "pending",
            proposed_amount_dong: 150000,
            note: "Sản phẩm thay thế đã hết",
          },
          allowed_actions: ["respond_conversion"],
          created_at: "2026-12-20T10:00:00Z",
        },
      ],
    });
    customerPost.mockResolvedValue({ data: { data: { id: 12 } } });
    renderDetail();

    await screen.findByText("Yêu cầu YC-00012");
    fireEvent.click(screen.getByRole("button", { name: "Xem chi tiết" }));
    expect(
      screen.getByText("Shop đề nghị chuyển sang trả hàng và hoàn tiền"),
    ).toBeTruthy();
    expect(screen.getByText(/Sản phẩm thay thế đã hết/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: accept ? "Đồng ý" : "Từ chối" }));

    await waitFor(() =>
      expect(customerPost).toHaveBeenCalledWith(
        "/customer/after-sales/12/conversion/respond",
        { accept },
      ),
    );
  });

  it("loads private evidence with the authenticated customer client and shows a preview", async () => {
    mockQueries({
      requests: [
        {
          id: 13,
          request_number: "YC-00013",
          type: "return_refund",
          status: "pending",
          reason_code: "defective",
          items: [{ order_item_id: 1, product_name: "Áo", quantity: 1 }],
          evidence: [
            {
              id: 901,
              kind: "image",
              mime_type: "image/png",
              original_name: "anh.png",
              url: "/api/customer/after-sales/evidence/901",
            },
          ],
          allowed_actions: ["cancel"],
          history: [],
          created_at: "2026-12-20T10:00:00Z",
        },
      ],
    });
    renderDetail();

    await screen.findByText("Yêu cầu YC-00013");
    fireEvent.click(screen.getByRole("button", { name: "Xem chi tiết" }));
    const img = await screen.findByAltText("anh.png");
    expect(img.getAttribute("src")).toBe("blob:mock");
    expect(customerGet).toHaveBeenCalledWith(
      "/customer/after-sales/evidence/901",
      { responseType: "blob" },
    );
    const link = img.closest("a");
    expect(link?.getAttribute("href")).toBe("blob:mock");
    expect(link?.getAttribute("href")).not.toContain("/api/customer/");
  });

  it("cancels the order only after confirmation and posts the order number", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValueOnce(false);
    renderDetail();

    fireEvent.click(await screen.findByRole("button", { name: "Hủy đơn hàng" }));
    expect(confirmSpy).toHaveBeenCalledWith(
      expect.stringContaining("ORD-42"),
    );
    expect(customerPost).not.toHaveBeenCalled();

    confirmSpy.mockReturnValueOnce(true);
    customerPost.mockResolvedValue({ data: { data: { status: "cancelled" } } });
    fireEvent.click(screen.getByRole("button", { name: "Hủy đơn hàng" }));

    await waitFor(() =>
      expect(customerPost).toHaveBeenCalledWith(
        "/customer/orders/ORD-42/cancel",
      ),
    );
    await waitFor(() =>
      expect(screen.queryByRole("button", { name: "Hủy đơn hàng" })).toBeNull(),
    );
    expect(screen.getByText("Đơn hàng đã hủy.")).toBeTruthy();
    expect(customerPost).toHaveBeenCalledTimes(1);
  });

  it("submits a return and refund request with items, computed amount, bank and idempotency key", async () => {
    customerPost.mockResolvedValue({ data: { data: { id: 20 } } });
    renderDetail();
    await openForm();

    fireEvent.click(screen.getByRole("radio", { name: "Trả hàng và hoàn tiền" }));
    fireEvent.change(screen.getByLabelText("Lý do"), {
      target: { value: "defective" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: "Áo (Đỏ / M)" }));
    fillBankAndConfirm();

    expect(
      screen.getByText(/Tổng giá trị sản phẩm đã chọn: 150\.000/),
    ).toBeTruthy();
    const submit = screen.getByRole("button", { name: "Gửi yêu cầu" });
    expect((submit as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(submit);

    await waitFor(() =>
      expect(customerPost).toHaveBeenCalledWith(
        "/customer/orders/ORD-42/after-sales",
        expect.objectContaining({
          type: "return_refund",
          reason_code: "defective",
          items: [{ order_item_id: 1, quantity: 1 }],
          amount_mode: "computed",
          bank_name: "ACB",
          bank_account_number: "123456789",
          bank_account_holder: "NGUYEN VAN A",
          confirmed_responsibility: true,
          idempotency_key: expect.stringMatching(
            /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
          ),
        }),
      ),
    );
  });

  it("uploads evidence first and attaches evidence_ids on submit", async () => {
    customerPost.mockImplementation(async (url: string) => {
      if (url === "/customer/after-sales/evidence") {
        return { data: { data: { id: 501, kind: "image" } } };
      }
      return { data: { data: { id: 22 } } };
    });
    const { container } = renderDetail();
    await openForm();

    const imageInput = container.querySelector(
      'input[type="file"][accept="image/*"]',
    ) as HTMLInputElement;
    const file = new File(["x"], "anh.png", { type: "image/png" });
    fireEvent.change(imageInput, { target: { files: [file] } });
    expect(screen.getByAltText("Ảnh minh chứng 1")).toBeTruthy();

    fireEvent.click(screen.getByRole("checkbox", { name: "Áo (Đỏ / M)" }));
    fireEvent.change(screen.getByLabelText("Lý do"), {
      target: { value: "defective" },
    });
    fillBankAndConfirm();
    fireEvent.click(screen.getByRole("button", { name: "Gửi yêu cầu" }));

    await waitFor(() =>
      expect(customerPost).toHaveBeenCalledWith(
        "/customer/after-sales/evidence",
        expect.any(FormData),
        expect.objectContaining({
          headers: { "Content-Type": "multipart/form-data" },
        }),
      ),
    );
    await waitFor(() =>
      expect(customerPost).toHaveBeenCalledWith(
        "/customer/orders/ORD-42/after-sales",
        expect.objectContaining({ evidence_ids: [501] }),
      ),
    );
  });

  it("retries only the remaining evidence files after an ambiguous upload failure", async () => {
    let evidenceUploads = 0;
    customerPost.mockImplementation(async (url: string) => {
      if (url === "/customer/after-sales/evidence") {
        evidenceUploads += 1;
        if (evidenceUploads === 2) {
          throw new Error("network error");
        }
        return {
          data: {
            data: { id: evidenceUploads === 1 ? 501 : 502, kind: "image" },
          },
        };
      }
      return { data: { data: { id: 24 } } };
    });
    const { container } = renderDetail();
    await openForm();

    const imageInput = container.querySelector(
      'input[type="file"][accept="image/*"]',
    ) as HTMLInputElement;
    const files = [
      new File(["x"], "anh-1.png", { type: "image/png" }),
      new File(["y"], "anh-2.png", { type: "image/png" }),
    ];
    fireEvent.change(imageInput, { target: { files } });
    fireEvent.click(screen.getByRole("checkbox", { name: "Áo (Đỏ / M)" }));
    fireEvent.change(screen.getByLabelText("Lý do"), {
      target: { value: "defective" },
    });
    fillBankAndConfirm();
    fireEvent.click(screen.getByRole("button", { name: "Gửi yêu cầu" }));

    expect(
      await screen.findByText(
        /Không xác nhận được phản hồi từ máy chủ\. Bấm gửi lại/,
      ),
    ).toBeTruthy();
    expect(evidenceUploads).toBe(2);
    expect(
      customerPost.mock.calls.some(
        (call) => call[0] === "/customer/orders/ORD-42/after-sales",
      ),
    ).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Gửi yêu cầu" }));
    await waitFor(() =>
      expect(customerPost).toHaveBeenCalledWith(
        "/customer/orders/ORD-42/after-sales",
        expect.objectContaining({ evidence_ids: [501, 502] }),
      ),
    );
    expect(evidenceUploads).toBe(3);
    const evidenceCalls = customerPost.mock.calls.filter(
      (call) => call[0] === "/customer/after-sales/evidence",
    );
    expect(evidenceCalls).toHaveLength(3);
  });

  it("validates custom refund amount, other reason and keeps submit disabled until valid", async () => {
    renderDetail();
    await openForm();

    fireEvent.click(
      screen.getByRole("radio", { name: "Hoàn tiền không cần trả hàng" }),
    );
    fireEvent.click(screen.getByRole("checkbox", { name: /Tôi xác nhận/ }));
    expect(
      (screen.getByRole("button", { name: "Gửi yêu cầu" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);

    fireEvent.change(screen.getByLabelText("Lý do"), {
      target: { value: "other" },
    });
    expect(screen.getByLabelText("Nhập lý do khác")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Nhập lý do khác"), {
      target: { value: "   " },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: "Quần" }));
    expect(screen.getByText("Vui lòng nhập lý do khác.")).toBeTruthy();

    fireEvent.change(screen.getByLabelText("Nhập lý do khác"), {
      target: { value: "Thiếu hàng" },
    });
    fireEvent.click(screen.getByRole("radio", { name: "Tự nhập số tiền" }));
    fillBankAndConfirm();
    expect(
      (screen.getByRole("button", { name: "Gửi yêu cầu" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
    expect(screen.getByText("Số tiền hoàn phải lớn hơn 0.")).toBeTruthy();
  });

  it("shows the selected-value refund bound by refundable amount", async () => {
    renderDetail();
    await openForm();
    fireEvent.click(screen.getByRole("checkbox", { name: "Áo (Đỏ / M)" }));
    fireEvent.change(screen.getByLabelText("Số lượng xử lý Áo (Đỏ / M)"), {
      target: { value: "2" },
    });
    expect(
      screen.getByText(/Tổng giá trị sản phẩm đã chọn: 300\.000/),
    ).toBeTruthy();
    expect(screen.getByText(/Số tiền hoàn tối đa: 295\.000/)).toBeTruthy();
  });

  it("submits an exchange with replacement variant and shipping address object", async () => {
    customerPost.mockResolvedValue({ data: { data: { id: 21 } } });
    renderDetail();
    await openForm();

    fireEvent.click(screen.getByRole("radio", { name: "Đổi hàng" }));
    fireEvent.change(screen.getByLabelText("Lý do"), {
      target: { value: "size_mismatch" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: "Áo (Đỏ / M)" }));
    fireEvent.change(screen.getByLabelText("Màu sắc muốn đổi"), {
      target: { value: "Xanh" },
    });
    fireEvent.change(screen.getByLabelText("Kích thước muốn đổi"), {
      target: { value: "M" },
    });
    fireEvent.change(screen.getByLabelText("Địa chỉ nhận hàng"), {
      target: { value: "addr-1" },
    });
    fireEvent.click(screen.getByRole("checkbox", { name: /Tôi xác nhận/ }));
    fireEvent.click(screen.getByRole("button", { name: "Gửi yêu cầu" }));

    await waitFor(() =>
      expect(customerPost).toHaveBeenCalledWith(
        "/customer/orders/ORD-42/after-sales",
        expect.objectContaining({
          type: "exchange",
          reason_code: "size_mismatch",
          items: [
            {
              order_item_id: 1,
              quantity: 1,
              replacement_variant_id: "13",
            },
          ],
          shipping_address: {
            street: "12 Lê Lợi",
            city: "TP.HCM",
            ward: "Bến Thành",
            province_code: 79,
            ward_code: 26743,
            name: "Nguyễn Văn A",
            phone: "0909000111",
          },
          confirmed_responsibility: true,
        }),
      ),
    );
    const payload = customerPost.mock.calls[0][1] as Record<string, unknown>;
    expect(payload.bank_name).toBeUndefined();
  });

  it("shows eligibility deadline, refund cap and one create action before the form opens", async () => {
    renderDetail();

    expect(
      await screen.findByText(/Có thể gửi yêu cầu đến hết/),
    ).toBeTruthy();
    expect(screen.getByText(/Hạn mức hoàn tối đa:/)).toBeTruthy();
    expect(
      screen.getAllByRole("button", { name: "Đổi trả / Hoàn tiền" }),
    ).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "Yêu cầu trả hàng" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Yêu cầu hoàn tiền" })).toBeNull();
    expect(
      screen.queryByRole("heading", { level: 4, name: "Đổi trả / Hoàn tiền" }),
    ).toBeNull();
    expect(screen.queryByRole("button", { name: "Gửi yêu cầu" })).toBeNull();
  });

  it("shows an expired reason immediately without a create action and keeps request history visible", async () => {
    mockQueries({
      eligibility: {
        ...baseEligibility,
        eligible: false,
        mode: "none",
        eligible_types: [],
        blockers: ["return_window_expired"],
        items: [],
      },
      requests: [
        {
          id: 30,
          request_number: "YC-00030",
          type: "return_refund",
          status: "rejected",
          reason_code: "defective",
          rejection_reason: "Sản phẩm đã qua sử dụng",
          requested_amount_dong: 150000,
          items: [
            {
              id: 1,
              order_item_id: 1,
              product_name: "Áo",
              variant_title: "Đỏ / M",
              quantity: 1,
              line_paid_dong: 150000,
            },
          ],
          allowed_actions: [],
          history: [
            {
              id: 1,
              event_type: "created",
              to_status: "pending",
              created_at: "2026-12-20T09:00:00Z",
            },
            {
              id: 2,
              event_type: "rejected",
              to_status: "rejected",
              note: "Sản phẩm đã qua sử dụng",
              created_at: "2026-12-21T09:00:00Z",
            },
          ],
          created_at: "2026-12-20T09:00:00Z",
        },
      ],
    });
    renderDetail();

    expect(
      await screen.findByText("Đơn hàng đã quá thời hạn 7 ngày kể từ khi giao."),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Đổi trả / Hoàn tiền" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Yêu cầu hoàn tiền" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Gửi yêu cầu" })).toBeNull();

    expect(await screen.findByText("Yêu cầu YC-00030")).toBeTruthy();
    expect(screen.getAllByText(/Sản phẩm đã qua sử dụng/).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("button", { name: "Xem chi tiết" }));
    expect(await screen.findByText("Lịch sử xử lý")).toBeTruthy();
    expect(screen.getByText("Yêu cầu bị từ chối")).toBeTruthy();
  });

  it.each([
    {name: "all pending", progress: 3, processed: 0, expected: "Đã có yêu cầu đổi trả / hoàn tiền đang được xử lý"},
    {name: "mixed pending and resolved", progress: 1, processed: 2, expected: "Đã có yêu cầu đổi trả / hoàn tiền đang được xử lý"},
    {name: "all resolved", progress: 0, processed: 3, expected: "Sản phẩm trong đơn đã được xử lý đổi trả / hoàn tiền"},
  ])("explains blocked items ($name) without implying a failed submission", async ({progress, processed, expected}) => {
    mockQueries({
      eligibility: {
        ...baseEligibility,
        eligible: false,
        blockers: ["no_eligible_items", "no_refundable_amount"],
        items: [{
          ...baseEligibility.items![0],
          purchased_quantity: 3,
          eligible_quantity: 0,
          in_progress_quantity: progress,
          processed_quantity: processed,
        }],
      },
      requests: [],
    });
    renderDetail();
    expect(await screen.findByText(expected)).toBeTruthy();
    expect(screen.queryByText("Đơn hàng không còn sản phẩm đủ điều kiện xử lý.")).toBeNull();
    expect(screen.queryByRole("button", { name: "Đổi trả / Hoàn tiền" })).toBeNull();
  });

  it("keeps the expiry reason if pending requests also block all items", async () => {
    mockQueries({
      eligibility: {
        ...baseEligibility,
        eligible: false,
        blockers: ["no_eligible_items", "return_window_expired"],
        items: [{
          ...baseEligibility.items![0],
          eligible_quantity: 0,
          in_progress_quantity: 2,
        }],
      },
      requests: [],
    });
    renderDetail();
    expect(await screen.findByText("Đơn hàng đã quá thời hạn 7 ngày kể từ khi giao.")).toBeTruthy();
    expect(screen.queryByText("Đã có yêu cầu đổi trả / hoàn tiền đang được xử lý")).toBeNull();
  });

  it("allows remaining items while a partial request is pending", async () => {
    mockQueries({
      eligibility: {
        ...baseEligibility,
        items: [
          {...baseEligibility.items![0], eligible_quantity: 1, in_progress_quantity: 1},
          baseEligibility.items![1],
        ],
      },
      requests: [],
    });
    renderDetail();
    expect(await screen.findByRole("button", {name: "Đổi trả / Hoàn tiền"})).toBeTruthy();
  });

  it("lists multiple eligibility blockers and keeps create hidden", async () => {
    mockQueries({
      eligibility: {
        ...baseEligibility,
        eligible: false,
        mode: "none",
        eligible_types: [],
        blockers: ["order_not_paid", "order_not_delivered"],
        items: [],
      },
      requests: [],
    });
    renderDetail();

    expect(
      await screen.findByText("Đơn hàng chưa được thanh toán."),
    ).toBeTruthy();
    expect(screen.getByText("Đơn hàng chưa được giao thành công.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Đổi trả / Hoàn tiền" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Yêu cầu hoàn tiền" })).toBeNull();
  });

  it("allows only refund without return for a paid order cancelled before delivery", async () => {
    mockQueries({
      eligibility: {
        ...baseEligibility,
        eligible: true,
        mode: "cancelled_refund",
        eligible_types: ["refund_only"],
        eligible_until: null,
        blockers: [],
        items: baseEligibility.items,
      },
      requests: [],
    });
    renderDetail();

    expect(
      await screen.findByText(/Đơn hàng đã thanh toán nhưng bị hủy trước khi giao/),
    ).toBeTruthy();
    expect(screen.getByText(/Hạn mức hoàn tối đa:/)).toBeTruthy();
    expect(screen.queryByText(/Có thể gửi yêu cầu đến hết/)).toBeNull();

    fireEvent.click(
      screen.getByRole("button", { name: "Yêu cầu hoàn tiền" }),
    );
    expect(
      await screen.findByRole("heading", { level: 4, name: "Đổi trả / Hoàn tiền" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("radio", { name: "Hoàn tiền không cần trả hàng" }),
    ).toBeTruthy();
    expect(screen.queryByRole("radio", { name: "Đổi hàng" })).toBeNull();
    expect(
      screen.queryByRole("radio", { name: "Trả hàng và hoàn tiền" }),
    ).toBeNull();
    expect(screen.queryByLabelText("Địa chỉ nhận hàng")).toBeNull();
  });

  it("keeps legacy request, return and refund history without legacy create buttons", async () => {
    mockQueries({
      actions: {
        ...baseActions,
        requests: [
          {
            id: 31,
            type: "return",
            status: "approved",
            reason: "Khách đổi size",
            items: [{ order_item_id: 1, quantity: 1 }],
            amount_dong: 150000,
            decision_note: "Đồng ý",
            created_at: "2026-12-19T09:00:00Z",
          },
        ],
        returns: [
          {
            id: 41,
            status: "restocked",
            items: [{ order_item_id: 1, quantity: 1 }],
            created_at: "2026-12-19T10:00:00Z",
          },
        ],
        refunds: [
          {
            id: 51,
            status: "confirmed",
            amount_dong: 50000,
            items: [{ order_item_id: 2, quantity: 1 }],
            created_at: "2026-12-19T11:00:00Z",
          },
        ],
      },
      requests: [],
    });
    renderDetail();

    expect(await screen.findByText("Yêu cầu của bạn")).toBeTruthy();
    expect(screen.getByText("Khách đổi size")).toBeTruthy();
    expect(screen.getByText("Ghi chú quyết định: Đồng ý")).toBeTruthy();
    expect(screen.getByText("Phiếu trả hàng")).toBeTruthy();
    expect(screen.getByText("Đã nhập kho")).toBeTruthy();
    expect(screen.getByText("Hoàn tiền")).toBeTruthy();
    expect(screen.getByText("Đã hoàn tiền")).toBeTruthy();
    expect(screen.getByText(/^50\.000/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Yêu cầu trả hàng" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Yêu cầu hoàn tiền" })).toBeNull();
  });

  it("refreshes eligibility and request cards after a mutation", async () => {
    let cancelled = false;
    mockQueries({
      requestsFactory: () =>
        baseRequests.map((row) =>
          cancelled && row.id === 7
            ? {
                ...row,
                status: "cancelled",
                allowed_actions: [],
                cancelled_at: "2026-12-22T09:00:00Z",
              }
            : row,
        ),
    });
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(true);
    customerPost.mockImplementation(async (url: string) => {
      if (url === "/customer/after-sales/7/cancel") {
        cancelled = true;
        return { data: { data: { id: 7, status: "cancelled" } } };
      }
      throw new Error(`Unexpected POST ${url}`);
    });
    renderDetail();

    await screen.findByText("Yêu cầu YC-00007");
    const listCallsBefore = customerGet.mock.calls.filter(
      (call) => call[0] === "/customer/after-sales",
    ).length;
    fireEvent.click(
      screen.getAllByRole("button", { name: "Hủy yêu cầu" })[0],
    );

    await waitFor(() =>
      expect(customerPost).toHaveBeenCalledWith(
        "/customer/after-sales/7/cancel",
      ),
    );
    await waitFor(() => {
      const listCallsAfter = customerGet.mock.calls.filter(
        (call) => call[0] === "/customer/after-sales",
      ).length;
      expect(listCallsAfter).toBeGreaterThan(listCallsBefore);
    });
    const cancelledCard = screen
      .getByText("Yêu cầu YC-00007")
      .closest("li") as HTMLElement;
    await waitFor(() =>
      expect(within(cancelledCard).getByText("Đã hủy")).toBeTruthy(),
    );
    expect(
      within(cancelledCard).queryByRole("button", { name: "Hủy yêu cầu" }),
    ).toBeNull();
    expect(within(cancelledCard).getByText("Yêu cầu đã hủy.")).toBeTruthy();
    expect(confirmSpy).toHaveBeenCalledWith(expect.stringContaining("YC-00007"));
  });

  it("retains historic order and refund controls but prevents buying again when sales are closed", async () => {
    salesStatus.openForSales = false;
    salesStatus.notice = {code:"subscription_required",message:"Cửa hàng tạm ngừng nhận đơn mới."};
    renderDetail();
    const buyAgain = await screen.findByRole("button", { name: "Mua lại" });
    expect(buyAgain).toHaveProperty("disabled", true);
    fireEvent.click(buyAgain);
    expect(addMock).not.toHaveBeenCalled();
    expect(await screen.findByText("Tiến trình giao hàng")).toBeTruthy();
    expect(await openForm()).toBeTruthy();
  });

  it("buys again into the current cart and reports missing or unavailable variants", async () => {
    addMock.mockImplementation(async ({ variant_id }: { variant_id: number }) => {
      if (variant_id === 11) return undefined;
      throw {
        response: {
          status: 422,
          data: { message: "Số lượng tồn kho không đủ." },
        },
      };
    });
    renderDetail();

    fireEvent.click(await screen.findByRole("button", { name: "Mua lại" }));

    await waitFor(() => expect(addMock).toHaveBeenCalledTimes(2));
    expect(addMock).toHaveBeenCalledWith({ variant_id: 11, quantity: 2 });
    expect(addMock).toHaveBeenCalledWith({ variant_id: 22, quantity: 1 });
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
    expect(vi.mocked(toast.error).mock.calls.at(-1)?.[0]).toContain("Đã thêm 1 sản phẩm");
    expect(vi.mocked(toast.error).mock.calls.at(-1)?.[0]).toContain("Số lượng tồn kho không đủ.");
  });

  it("steps the item quantity with accessible controls inside the form", async () => {
    renderDetail();
    await openForm();
    fireEvent.click(screen.getByRole("checkbox", { name: "Áo (Đỏ / M)" }));
    const input = screen.getByLabelText("Số lượng xử lý Áo (Đỏ / M)") as HTMLInputElement;
    const decrease = screen.getByRole("button", { name: "Giảm số lượng Áo (Đỏ / M)" });
    const increase = screen.getByRole("button", { name: "Tăng số lượng Áo (Đỏ / M)" });
    expect(input.value).toBe("1");
    expect(decrease.hasAttribute("disabled")).toBe(true);
    expect(increase.hasAttribute("disabled")).toBe(false);

    fireEvent.click(increase);
    expect(input.value).toBe("2");
    expect(increase.hasAttribute("disabled")).toBe(true);
    expect(decrease.hasAttribute("disabled")).toBe(false);

    fireEvent.click(decrease);
    expect(input.value).toBe("1");
  });

  it("keeps action buttons in one wrapping flex row and the buy-again note last", async () => {
    mockQueries({
      actions: { ...baseActions, can_cancel: false } as CustomerOrderActions,
      requests: [],
    });
    renderDetail();
    const afterSalesButton = await screen.findByRole("button", {
      name: "Đổi trả / Hoàn tiền",
    });
    const buyAgain = screen.getByRole("button", { name: "Mua lại" });
    const actionRow = buyAgain.parentElement?.parentElement;
    expect(actionRow?.className).toContain("sm:flex");
    expect(actionRow?.className).toContain("sm:flex-wrap");
    expect(buyAgain.parentElement?.className).toContain("contents");
    const note = screen.getByText(/Giá và tồn kho hiện tại/);
    expect(note.className).toContain("order-last");
    expect(note.className).toContain("sm:basis-full");
    for (const button of [buyAgain, afterSalesButton]) {
      expect(button.className).toContain("min-h-11");
      expect(button.className).toContain("whitespace-nowrap");
    }
  });
});
