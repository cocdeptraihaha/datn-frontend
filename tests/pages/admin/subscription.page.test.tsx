import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import api from "@/lib/api";
import { QueryWrapper } from "../../support/test-utils";
import { entitlementResponse } from "../../support/merchant-entitlements-fixture";
import SubscriptionPage from "@/app/(app)/admin/subscription/page";

const { accessState, tokenState, routerPush } = vi.hoisted(() => ({
  accessState: {
    tenantId: "shop-a" as string | null,
    tenantName: "Shop A" as string | null,
    role: "owner" as string | null,
    tenantStatus: "active" as string | null,
    canWrite: true,
    loading: false,
  },
  tokenState: { value: "token-123" as string | null },
  routerPush: vi.fn(),
}));

vi.mock("next/navigation", async () =>
  (await import("../../support/test-mocks")).createNavigationMockModule({
    push: routerPush,
  }),
);

vi.mock("next/link", async () =>
  (await import("../../support/test-mocks")).createLinkMockModule(),
);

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

const subscriptionPayload = (options?: {
  status?: string;
  planPrice?: string;
}) => {
  const status = options?.status ?? "trialing";
  return {
    status,
    renewal_reminders_enabled: false,
    can_manage_renewal_reminders: false,
    renewal_reminder: null,
    subscription: {
      id: 1,
      tenant_id: accessState.tenantId,
      status,
      starts_at: "2026-12-01T00:00:00Z",
      trial_ends_at: "2026-12-24T00:00:00Z",
      ends_at: "2026-12-24T00:00:00Z",
      plan: {
        id: 1,
        name: "Starter",
        price: options?.planPrice ?? "250000.00",
        interval: "month",
      },
    },
  };
};

const mockGets = (subscriptionOptions?: {
  status?: string;
  planPrice?: string;
}) => {
  vi.mocked(api.get).mockImplementation(async (url: string, config?: unknown) => {
    if (url === "/admin/subscription/entitlements") return entitlementResponse(String((config as {headers?: Record<string,string>} | undefined)?.headers?.["X-Tenant-Id"] ?? accessState.tenantId));
    const requestConfig = (config ?? {}) as {
      params?: Record<string, unknown>;
      headers?: Record<string, string>;
    };
    if (url === "/admin/subscription") {
      return { data: { data: subscriptionPayload(subscriptionOptions) } } as never;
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
    routerPush.mockReset();
  });

  it("loads the per-shop subscription and invoices with explicit tenant_id", async () => {
    mockGets();

    render(<SubscriptionPage />, { wrapper: QueryWrapper });

    expect(await screen.findByText("Gói cước hiện tại của cửa hàng")).toBeTruthy();
    expect(await screen.findByText("INV-A-5")).toBeTruthy();
    expect(screen.getByText(/Đang dùng thử/)).toBeTruthy();
    expect(screen.queryByLabelText(/Số tiền \(nhập tay\)/i)).toBeNull();
    expect(screen.queryByText(/sandbox/i)).toBeNull();
    expect(
      vi.mocked(api.get).mock.calls.some(([url]) => url === "/subscription/plans"),
    ).toBe(false);

    const statusSelect = screen.getByLabelText("Trạng thái") as HTMLSelectElement;
    expect(statusSelect.value).toBe("active");
    expect(statusSelect.selectedOptions[0]?.textContent).toBe(
      "Chờ thanh toán và đã thanh toán",
    );
    expect(
      within(statusSelect).getByRole("option", { name: "Tất cả trạng thái" }),
    ).toBeTruthy();

    const invoicesCall = vi.mocked(api.get).mock.calls.find(([url]) => url === "/subscription/invoices");
    expect(invoicesCall?.[0]).toBe("/subscription/invoices");
    expect(invoicesCall?.[1]).toMatchObject({
      params: expect.objectContaining({
        tenant_id: "shop-a",
        status: "active",
        page: 1,
        per_page: 10,
      }),
      headers: { "X-Tenant-Id": "shop-a" },
    });
  });

  it("only presents enforced resource limits in the merchant subscription summary", async () => {
    mockGets();
    render(<SubscriptionPage />, { wrapper: QueryWrapper });

    const summary = within(screen.getByRole("region", { name: "Quyền và hạn mức hiệu lực" }));
    for (const name of ["Sản phẩm", "Nhân viên", "Dung lượng media"]) {
      expect(await summary.findByRole("heading", { name })).toBeTruthy();
    }
    expect(summary.getAllByRole("article")).toHaveLength(3);
    expect(summary.queryByText("Tên miền riêng (theo dõi)")).toBeNull();
    expect(summary.queryByText("Cơ sở dữ liệu (theo dõi)")).toBeNull();
    expect(summary.getByRole("heading", { name: "Tính năng AI trong gói" })).toBeTruthy();
  });

  it.each([200, 201])(
    "renews the current paid plan on %i and navigates to the invoice payment page",
    async (status) => {
      mockGets();
      vi.mocked(api.post).mockResolvedValue({
        status,
        data: { data: invoice },
      } as never);

      render(<SubscriptionPage />, { wrapper: QueryWrapper });
      const renewButton = await screen.findByRole("button", { name: "Gia hạn" });
      expect(screen.queryByText("Tạo hóa đơn sandbox theo gói")).toBeNull();
      expect(
        vi.mocked(api.get).mock.calls.some(
          ([url]) => url === "/subscription/plans",
        ),
      ).toBe(false);

      fireEvent.click(renewButton);

      await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
      expect(api.post).toHaveBeenCalledWith(
        "/subscription/invoices",
        { tenant_id: "shop-a", plan_id: 1, renewal_subscription_id: 1 },
        { headers: { "X-Tenant-Id": "shop-a" } },
      );
      await waitFor(() =>
        expect(routerPush).toHaveBeenCalledWith("/admin/subscription/invoices/5"),
      );
      expect(screen.queryByText("Hướng dẫn thanh toán")).toBeNull();
      expect(
        vi
          .mocked(api.get)
          .mock.calls.some(([url]) => url === "/subscription/invoices/5"),
      ).toBe(false);
    },
  );
  it("links invoice history rows to the dedicated service invoice page", async () => {
    mockGets();

    render(<SubscriptionPage />, { wrapper: QueryWrapper });
    await screen.findByText("INV-A-5");

    const link = screen.getByRole("link", { name: "Thanh toán / chi tiết" });
    expect(link.getAttribute("href")).toBe("/admin/subscription/invoices/5");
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

  it("hides the Gia hạn button while the shop is suspended or read-only", async () => {
    accessState.tenantStatus = "suspended";
    mockGets();

    const { rerender } = render(<SubscriptionPage />, { wrapper: QueryWrapper });
    expect(await screen.findByText(/Đang dùng thử/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Gia hạn" })).toBeNull();

    accessState.tenantStatus = "active";
    accessState.canWrite = false;
    rerender(<SubscriptionPage />);
    expect(screen.queryByRole("button", { name: "Gia hạn" })).toBeNull();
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

  it("hides the Gia hạn button when the plan is free or the subscription is not renewable", async () => {
    mockGets({ status: "active", planPrice: "0.00" });
    render(<SubscriptionPage />, { wrapper: QueryWrapper });
    expect(await screen.findAllByText(/Đang hoạt động/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Gia hạn" })).toBeNull();

    cleanup();
    vi.resetAllMocks();
    routerPush.mockReset();
    mockGets({ status: "expired", planPrice: "250000.00" });
    render(<SubscriptionPage />, { wrapper: QueryWrapper });
    expect(await screen.findByText(/Đã hết hạn/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Gia hạn" })).toBeNull();
  });

  it("guards renewal against duplicate clicks while the POST is pending", async () => {
    mockGets();
    let resolvePost: (value: unknown) => void = () => {};
    vi.mocked(api.post).mockReturnValue(
      new Promise((resolve) => {
        resolvePost = resolve;
      }) as never,
    );

    render(<SubscriptionPage />, { wrapper: QueryWrapper });
    const renewButton = (await screen.findByRole("button", {
      name: "Gia hạn",
    })) as HTMLButtonElement;
    fireEvent.click(renewButton);
    fireEvent.click(renewButton);

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(renewButton.disabled).toBe(true);

    resolvePost({ status: 201, data: { data: invoice } });
    await waitFor(() =>
      expect(routerPush).toHaveBeenCalledWith("/admin/subscription/invoices/5"),
    );
  });

  it("surfaces renewal errors and unlocks the button for retry", async () => {
    mockGets();
    vi.mocked(api.post).mockRejectedValueOnce({
      response: {
        status: 422,
        data: { message: "Không thể gia hạn gói cước." },
      },
    });

    render(<SubscriptionPage />, { wrapper: QueryWrapper });
    const renewButton = (await screen.findByRole("button", {
      name: "Gia hạn",
    })) as HTMLButtonElement;
    fireEvent.click(renewButton);

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(await screen.findByText("Không thể gia hạn gói cước.")).toBeTruthy();
    expect(toast.error).toHaveBeenCalledWith("Không thể gia hạn gói cước.");
    expect(routerPush).not.toHaveBeenCalled();
    await waitFor(() => expect(renewButton.disabled).toBe(false));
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
  it("supports filtering cancelled invoices and displays the Vietnamese cancelled status", async () => {
    const cancelledInvoice = { ...invoice, status: "cancelled" };
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/subscription/entitlements") return entitlementResponse(accessState.tenantId ?? "shop-a");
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
        return {
          data: {
            data: [cancelledInvoice],
            meta: { current_page: 1, last_page: 1, per_page: 10, total: 1 },
          },
        } as never;
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    render(<SubscriptionPage />, { wrapper: QueryWrapper });
    expect(await screen.findByText("INV-A-5")).toBeTruthy();

    const table = screen.getByRole("table");
    expect(within(table).getByText("Đã hủy")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Xem chi tiết" }).getAttribute("href")).toBe(
      "/admin/subscription/invoices/5",
    );
    expect(screen.queryByRole("link", { name: "Thanh toán / chi tiết" })).toBeNull();

    fireEvent.change(screen.getByLabelText("Trạng thái"), {
      target: { value: "cancelled" },
    });

    await waitFor(() => {
      const lastInvoicesCall = vi
        .mocked(api.get)
        .mock.calls.filter(([url]) => url === "/subscription/invoices")
        .at(-1);
      expect(lastInvoicesCall?.[1]).toMatchObject({
        params: expect.objectContaining({
          tenant_id: "shop-a",
          status: "cancelled",
          page: 1,
        }),
        headers: { "X-Tenant-Id": "shop-a" },
      });
    });
  });

  it("displays the Vietnamese expired status for expired invoices", async () => {
    const expiredInvoice = { ...invoice, status: "expired" };
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/subscription/entitlements") return entitlementResponse(accessState.tenantId ?? "shop-a");
      if (url === "/admin/subscription") {
        return { data: { data: subscriptionPayload() } } as never;
      }
      if (url === "/subscription/invoices") {
        return {
          data: {
            data: [expiredInvoice],
            meta: { current_page: 1, last_page: 1, per_page: 10, total: 1 },
          },
        } as never;
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    render(<SubscriptionPage />, { wrapper: QueryWrapper });
    await screen.findByLabelText("Trạng thái");
    fireEvent.change(screen.getByLabelText("Trạng thái"), {
      target: { value: "expired" },
    });

    expect(await screen.findByText("INV-A-5")).toBeTruthy();

    const table = screen.getByRole("table");
    expect(within(table).getByText("Đã hết hạn")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Xem chi tiết" }).getAttribute("href")).toBe(
      "/admin/subscription/invoices/5",
    );
    expect(screen.queryByRole("link", { name: "Thanh toán / chi tiết" })).toBeNull();

    await waitFor(() => {
      const lastInvoicesCall = vi
        .mocked(api.get)
        .mock.calls.filter(([url]) => url === "/subscription/invoices")
        .at(-1);
      expect(lastInvoicesCall?.[1]).toMatchObject({
        params: expect.objectContaining({
          tenant_id: "shop-a",
          status: "expired",
          page: 1,
        }),
      });
    });
  });
  it("uses backend pagination meta with numbered pages, range totals, and prev/next", async () => {
    vi.mocked(api.get).mockImplementation(async (url: string, config?: unknown) => {
    if (url === "/admin/subscription/entitlements") return entitlementResponse(String((config as {headers?: Record<string,string>} | undefined)?.headers?.["X-Tenant-Id"] ?? accessState.tenantId));
      const params = ((config ?? {}) as { params?: Record<string, unknown> }).params ?? {};
      if (url === "/admin/subscription") {
        return { data: { data: subscriptionPayload() } } as never;
      }
      if (url === "/subscription/invoices") {
        const page = Number(params.page ?? 1);
        const row = { ...invoice, id: 100 + page, invoice_number: `INV-P${page}` };
        return {
          data: {
            data: [row],
            meta: { current_page: page, last_page: 3, per_page: 10, total: 25 },
          },
        } as never;
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    render(<SubscriptionPage />, { wrapper: QueryWrapper });
    const card = await screen.findByRole("region", {
      name: "Hóa đơn gói cước của cửa hàng",
    });
    expect(await within(card).findByText("INV-P1")).toBeTruthy();    expect(within(card).getByText("Hiển thị 1–10 trong 25 hóa đơn")).toBeTruthy();
    expect(within(card).getByRole("button", { name: "Trang 1" }).getAttribute("aria-current")).toBe("page");

    fireEvent.click(within(card).getByRole("button", { name: "Trang 2" }));
    expect(await within(card).findByText("INV-P2")).toBeTruthy();
    expect(within(card).getByText("Hiển thị 11–20 trong 25 hóa đơn")).toBeTruthy();
    expect(within(card).getByRole("button", { name: "Trang 2" }).getAttribute("aria-current")).toBe("page");

    fireEvent.click(within(card).getByRole("button", { name: "Trang sau" }));
    expect(await within(card).findByText("INV-P3")).toBeTruthy();
    expect(within(card).getByText("Hiển thị 21–25 trong 25 hóa đơn")).toBeTruthy();
    expect((within(card).getByRole("button", { name: "Trang sau" }) as HTMLButtonElement).disabled).toBe(true);

    fireEvent.click(within(card).getByRole("button", { name: "Trang trước" }));
    expect(await within(card).findByText("INV-P2")).toBeTruthy();
    const lastCall = vi.mocked(api.get).mock.calls.filter(([url]) => url === "/subscription/invoices").at(-1);
    expect(lastCall?.[1]).toMatchObject({
      params: expect.objectContaining({ status: "active", page: 2, per_page: 10 }),
      headers: { "X-Tenant-Id": "shop-a" },
    });
  });  it("returns to the last valid page when the result set shrinks", async () => {
    vi.mocked(api.get).mockImplementation(async (url: string, config?: unknown) => {
    if (url === "/admin/subscription/entitlements") return entitlementResponse(String((config as {headers?: Record<string,string>} | undefined)?.headers?.["X-Tenant-Id"] ?? accessState.tenantId));
      const params = ((config ?? {}) as { params?: Record<string, unknown> }).params ?? {};
      if (url === "/admin/subscription") {
        return { data: { data: subscriptionPayload() } } as never;
      }
      if (url === "/subscription/invoices") {
        const page = Number(params.page ?? 1);
        if (page >= 3) {
          return {
            data: {
              data: [],
              meta: { current_page: page, last_page: 2, per_page: 10, total: 12 },
            },
          } as never;
        }
        const row = { ...invoice, id: 200 + page, invoice_number: `INV-S${page}` };
        return {
          data: {
            data: [row],
            meta: { current_page: page, last_page: page === 1 ? 3 : 2, per_page: 10, total: 12 },
          },
        } as never;
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    render(<SubscriptionPage />, { wrapper: QueryWrapper });
    const card = await screen.findByRole("region", {
      name: "Hóa đơn gói cước của cửa hàng",
    });
    expect(await within(card).findByText("INV-S1")).toBeTruthy();

    fireEvent.click(within(card).getByRole("button", { name: "Trang 3" }));
    await waitFor(() => {
      const lastCall = vi.mocked(api.get).mock.calls.filter(([url]) => url === "/subscription/invoices").at(-1);
      expect(lastCall?.[1]).toMatchObject({
        params: expect.objectContaining({ page: 2, status: "active" }),
      });
    });
    expect(await within(card).findByText("INV-S2")).toBeTruthy();
  });  it("resets to page 1 when the status filter changes and omits status for All", async () => {
    vi.mocked(api.get).mockImplementation(async (url: string, config?: unknown) => {
    if (url === "/admin/subscription/entitlements") return entitlementResponse(String((config as {headers?: Record<string,string>} | undefined)?.headers?.["X-Tenant-Id"] ?? accessState.tenantId));
      const params = ((config ?? {}) as { params?: Record<string, unknown> }).params ?? {};
      if (url === "/admin/subscription") {
        return { data: { data: subscriptionPayload() } } as never;
      }
      if (url === "/subscription/invoices") {
        const page = Number(params.page ?? 1);
        const status = String(params.status ?? "all");
        const row = { ...invoice, id: 300 + page, invoice_number: `INV-${status}-${page}` };
        return {
          data: {
            data: [row],
            meta: { current_page: page, last_page: 3, per_page: 10, total: 25 },
          },
        } as never;
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    render(<SubscriptionPage />, { wrapper: QueryWrapper });
    const card = await screen.findByRole("region", {
      name: "Hóa đơn gói cước của cửa hàng",
    });
    expect(await within(card).findByText("INV-active-1")).toBeTruthy();

    fireEvent.click(within(card).getByRole("button", { name: "Trang 2" }));
    expect(await within(card).findByText("INV-active-2")).toBeTruthy();    fireEvent.change(screen.getByLabelText("Trạng thái"), {
      target: { value: "pending" },
    });
    expect(await within(card).findByText("INV-pending-1")).toBeTruthy();
    await waitFor(() => {
      const lastCall = vi.mocked(api.get).mock.calls.filter(([url]) => url === "/subscription/invoices").at(-1);
      expect(lastCall?.[1]).toMatchObject({
        params: expect.objectContaining({
          tenant_id: "shop-a",
          status: "pending",
          page: 1,
          per_page: 10,
        }),
        headers: { "X-Tenant-Id": "shop-a" },
      });
    });

    fireEvent.change(screen.getByLabelText("Trạng thái"), {
      target: { value: "" },
    });
    expect(await within(card).findByText("INV-all-1")).toBeTruthy();
    await waitFor(() => {
      const lastCall = vi.mocked(api.get).mock.calls.filter(([url]) => url === "/subscription/invoices").at(-1);
      const params = ((lastCall?.[1] ?? {}) as { params?: Record<string, unknown> }).params ?? {};
      expect(params).toMatchObject({
        tenant_id: "shop-a",
        page: 1,
        per_page: 10,
      });
      expect(params).not.toHaveProperty("status");
    });
  });

  it("shows the empty state and zero total when no invoices match", async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url === "/admin/subscription/entitlements") return entitlementResponse(accessState.tenantId ?? "shop-a");
      if (url === "/admin/subscription") {
        return { data: { data: subscriptionPayload() } } as never;
      }
      if (url === "/subscription/invoices") {
        return {
          data: {
            data: [],
            meta: { current_page: 1, last_page: 1, per_page: 10, total: 0 },
          },
        } as never;
      }
      throw new Error(`Unexpected GET ${url}`);
    });

    render(<SubscriptionPage />, { wrapper: QueryWrapper });
    const card = await screen.findByRole("region", {
      name: "Hóa đơn gói cước của cửa hàng",
    });
    expect(
      await within(card).findByText("Cửa hàng chưa có hóa đơn nào phù hợp."),
    ).toBeTruthy();
    expect(within(card).getByText("Không có hóa đơn nào")).toBeTruthy();
  });});
