import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import SubscriptionPage from "@/app/(app)/admin/subscription/page";

const { accessState, tokenState } = vi.hoisted(() => ({
  accessState: {
    tenantId: "shop-a" as string | null,
    tenantName: "Shop A" as string | null,
    role: "owner" as string | null,
    tenantStatus: "active" as string | null,
    canWrite: true,
    loading: false,
  },
  tokenState: { value: "token-123" as string | null },
}));

vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => accessState,
}));

vi.mock("@/lib/useAccessToken", () => ({
  useAccessToken: () => tokenState.value,
}));

vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get", "post"]),
);

vi.mock("sonner", async () =>
  (await import("../../support/test-mocks")).createSonnerMockModule(["success", "error", "info"]),
);

const plans = [
  { id: 1, name: "Starter", slug: "starter", price: "250000.00", interval: "month" },
  { id: 2, name: "Growth", slug: "growth", price: "590000.00", interval: "month" },
];

const invoice = {
  id: 5,
  invoice_number: "INV-A-5",
  tenant_id: "shop-a",
  plan_id: 1,
  amount: "250000.00",
  discount_amount: "0.00",
  refunded_amount: "0.00",
  status: "pending",
  environment: "sandbox",
  expires_at: "2026-12-30T10:00:00Z",
  paid_at: null,
  billing_start: "2026-12-17",
  billing_end: "2027-01-17",
  plan: { id: 1, name: "Starter" },
  tenant: { id: "shop-a", name: "Shop A" },
};

const detail = {
  ...invoice,
  payment_instructions_available: true,
  payment_instructions: {
    environment: "sandbox",
    amount: "250000.00",
    currency: "VND",
    reference: "INV-A-5",
    expires_at: "2026-12-30T10:00:00Z",
    qr_url: "https://img.vietqr.io/image/demo.png",
    transfer_content: "INV-A-5",
    note: "Chuyển khoản đúng số tiền và nội dung.",
    bank: {
      bank_bin: "970422",
      bank_name: "Ngân hàng Demo",
      account_number: "0000000001",
      account_holder: "DATN E2E",
    },
  },
  reconciliation: {
    status: "awaiting_payment",
    totals: { payments: "0.00", refunds: "0.00", net: "0.00" },
    transactions: [],
    reconciliation_cases: [],
  },
};

const mockGets = (overrides: Record<string, unknown> = {}) => {
  vi.mocked(api.get).mockImplementation(async (url: string, config?: unknown) => {
    const requestConfig = (config ?? {}) as {
      params?: Record<string, unknown>;
      headers?: Record<string, string>;
    };
    if (url === "/subscription/plans") return { data: { data: plans } } as never;
    if (url === "/admin/subscription") {
      return {
        data: {
          data: {
            status: "trialing",
            subscription: {
              id: 1,
              tenant_id: accessState.tenantId,
              status: "trialing",
              starts_at: "2026-12-01T00:00:00Z",
              trial_ends_at: "2026-12-24T00:00:00Z",
              ends_at: "2026-12-24T00:00:00Z",
              plan: { id: 1, name: "Starter", price: "250000.00", interval: "month" },
            },
          },
        },
      } as never;
    }
    if (url === "/subscription/invoices") {
      const tenantId = requestConfig.params?.tenant_id;
      const rows = tenantId === "shop-b"
        ? [{ ...invoice, id: 6, invoice_number: "INV-B-6", tenant_id: "shop-b" }]
        : [invoice];
      return {
        data: {
          data: rows,
          meta: { current_page: 1, last_page: 1, per_page: 10, total: rows.length },
        },
      } as never;
    }
    if (url.startsWith("/subscription/invoices/")) {
      if (overrides.detailError) throw overrides.detailError;
      return { data: { data: overrides.detail ?? detail } } as never;
    }
    throw new Error(`Unexpected GET ${url}`);
  });
};

afterEach(cleanup);

describe("Merchant SubscriptionPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    accessState.tenantId = "shop-a";
    accessState.tenantName = "Shop A";
    accessState.role = "owner";
    accessState.tenantStatus = "active";
    accessState.canWrite = true;
    accessState.loading = false;
    tokenState.value = "token-123";
  });

  it("loads the per-shop subscription and invoices with explicit tenant_id", async () => {
    mockGets();

    render(<SubscriptionPage />, { wrapper: QueryWrapper });

    expect(await screen.findByText("Gói cước hiện tại của cửa hàng")).toBeTruthy();
    expect(await screen.findByText("INV-A-5")).toBeTruthy();
    expect(screen.getByText(/Đang dùng thử/)).toBeTruthy();
    expect(screen.queryByLabelText(/Số tiền \(nhập tay\)/i)).toBeNull();

    const invoicesCall = vi.mocked(api.get).mock.calls.find(([url]) => url === "/subscription/invoices");
    expect(invoicesCall?.[0]).toBe("/subscription/invoices");
    expect(invoicesCall?.[1]).toMatchObject({
      params: expect.objectContaining({ tenant_id: "shop-a" }),
      headers: { "X-Tenant-Id": "shop-a" },
    });
  });

  it("creates a sandbox invoice using only tenant_id and plan_id, then shows instructions and reconciliation", async () => {
    mockGets();
    vi.mocked(api.post).mockResolvedValue({ data: { data: invoice } } as never);

    render(<SubscriptionPage />, { wrapper: QueryWrapper });
    await screen.findByText("Tạo hóa đơn sandbox theo gói");
    await screen.findByRole("option", { name: /Growth/ });

    fireEvent.change(screen.getByLabelText("Gói cước"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Tạo hóa đơn theo gói" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith(
      "/subscription/invoices",
      { tenant_id: "shop-a", plan_id: 2 },
      { headers: { "X-Tenant-Id": "shop-a" } },
    );
    expect(await screen.findByText("Hướng dẫn thanh toán")).toBeTruthy();
    expect(screen.getByText(/Ngân hàng Demo/)).toBeTruthy();
    expect(screen.getAllByText("INV-A-5").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Đang chờ thanh toán").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: /Làm mới đối soát/ })).toBeTruthy();

    const detailCall = vi
      .mocked(api.get)
      .mock.calls.find(([url]) => url === "/subscription/invoices/5");
    expect(detailCall?.[1]).toMatchObject({
      headers: { "X-Tenant-Id": "shop-a" },
    });
  });

  it("fails closed when sandbox bank instructions are not configured", async () => {
    mockGets({
      detail: {
        ...detail,
        payment_instructions_available: false,
        payment_instructions: null,
      },
    });

    render(<SubscriptionPage />, { wrapper: QueryWrapper });
    await screen.findByText("INV-A-5");

    fireEvent.click(screen.getByRole("button", { name: "Thanh toán / chi tiết" }));

    expect(
      await screen.findByText(/chưa cấu hình tài khoản ngân hàng sandbox/i),
    ).toBeTruthy();
    expect(screen.queryByText("Mã VietQR sandbox cho hóa đơn")).toBeNull();
  });

  it("does not show invoices from another shop after switching tenants", async () => {
    mockGets();

    const { rerender } = render(<SubscriptionPage />, { wrapper: QueryWrapper });
    expect(await screen.findByText("INV-A-5")).toBeTruthy();

    accessState.tenantId = "shop-b";
    accessState.tenantName = "Shop B";
    rerender(<SubscriptionPage />);

    expect(await screen.findByText("INV-B-6")).toBeTruthy();
    expect(screen.queryByText("INV-A-5")).toBeNull();
    const lastInvoicesCall = vi
      .mocked(api.get)
      .mock.calls.filter(([url]) => url === "/subscription/invoices")
      .at(-1);
    expect(lastInvoicesCall?.[1]).toMatchObject({
      params: expect.objectContaining({ tenant_id: "shop-b" }),
    });
  });

  it("disables invoice creation while the shop is suspended", async () => {
    accessState.tenantStatus = "suspended";
    accessState.canWrite = false;
    mockGets();

    render(<SubscriptionPage />, { wrapper: QueryWrapper });

    expect(
      await screen.findByText(/Cửa hàng đang tạm dừng hoặc phiên hiện tại không có quyền ghi/),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Tạo hóa đơn theo gói" })).toBeNull();
  });

  it("does not render billing data for non-owner or missing tenant context", async () => {
    accessState.role = "staff";
    mockGets();

    const { rerender } = render(<SubscriptionPage />, { wrapper: QueryWrapper });
    expect(screen.getByText(/Chỉ chủ cửa hàng/)).toBeTruthy();
    expect(screen.queryByText("INV-A-5")).toBeNull();

    accessState.role = "owner";
    accessState.tenantId = null;
    mockGets();
    rerender(<SubscriptionPage />);
    expect(await screen.findByText(/Chưa xác định được cửa hàng/)).toBeTruthy();
  });

  it("requires a plan before creating an invoice and surfaces plan validation errors", async () => {
    mockGets();
    vi.mocked(api.post).mockRejectedValueOnce({
      response: {
        status: 422,
        data: {
          message: "Dữ liệu không hợp lệ.",
          errors: { plan_id: ["Gói cước không còn hiệu lực."] },
        },
      },
    });

    render(<SubscriptionPage />, { wrapper: QueryWrapper });
    await screen.findByRole("option", { name: /Growth/ });
    const createButton = screen.getByRole("button", {
      name: "Tạo hóa đơn theo gói",
    }) as HTMLButtonElement;

    expect(createButton.disabled).toBe(true);
    expect(api.post).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Gói cước"), {
      target: { value: "2" },
    });
    expect(createButton.disabled).toBe(false);

    fireEvent.click(createButton);

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("Gói cước không còn hiệu lực.")).toBeTruthy();
    expect(toast.error).toHaveBeenCalledWith("Dữ liệu không hợp lệ.");
    await waitFor(() => expect(createButton.disabled).toBe(false));
  });

  it("sends the status filter with tenant-scoped invoice requests and resets to page 1", async () => {
    mockGets();

    render(<SubscriptionPage />, { wrapper: QueryWrapper });
    await screen.findByText("INV-A-5");

    fireEvent.change(screen.getByLabelText("Trạng thái"), {
      target: { value: "paid" },
    });

    await waitFor(() => {
      const lastInvoicesCall = vi
        .mocked(api.get)
        .mock.calls.filter(([url]) => url === "/subscription/invoices")
        .at(-1);
      expect(lastInvoicesCall?.[1]).toMatchObject({
        params: expect.objectContaining({
          tenant_id: "shop-a",
          status: "paid",
          page: 1,
          per_page: 10,
        }),
        headers: { "X-Tenant-Id": "shop-a" },
      });
    });
  });

  it("shows the tenant-scoped invoice detail error message", async () => {
    mockGets({
      detailError: {
        response: {
          status: 500,
          data: { message: "Không thể tải chi tiết hóa đơn thử." },
        },
      },
    });

    render(<SubscriptionPage />, { wrapper: QueryWrapper });
    await screen.findByText("INV-A-5");

    fireEvent.click(screen.getByRole("button", { name: "Thanh toán / chi tiết" }));

    expect(
      await screen.findByText("Không thể tải chi tiết hóa đơn thử."),
    ).toBeTruthy();
    const detailCall = vi
      .mocked(api.get)
      .mock.calls.find(([url]) => url === "/subscription/invoices/5");
    expect(detailCall?.[1]).toMatchObject({
      headers: { "X-Tenant-Id": "shop-a" },
    });
  });
});
