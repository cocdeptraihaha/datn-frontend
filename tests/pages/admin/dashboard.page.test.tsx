import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import DashboardPageContent from "@/features/admin/dashboard/DashboardPageContent";
import type { DashboardData } from "@/features/admin/dashboard/dashboard-format";
import { QueryWrapper } from "../../support/test-utils";
import api from "@/lib/api";
import { vietnamTodayIso, addDaysIso } from "@/lib/date-utils";

const access = vi.hoisted(() => ({ tenantId: "shop-a", can: (() => true) as (permission: string) => boolean }));
vi.mock("@/components/admin/AdminAccessProvider", () => ({ useAdminAccess: () => access }));
vi.mock("@/lib/api", async () =>
  (await import("../../support/test-mocks")).createApiMockModule(["get"], {
    tenantIdKey: true,
  }),
);
vi.mock("next/dynamic", () => ({
  default: () => function ChartStub() { return <div data-testid="dashboard-charts" />; },
}));

const report: DashboardData = {
  generated_at: "2026-12-26T03:00:00Z",
  range: {
    from: "2026-12-15", to: "2026-12-15", group_by: "day", days: 1,
    label: "15/12/2026", previous_from: "2026-12-14", previous_to: "2026-12-14", previous_label: "14/12/2026",
  },
  kpis: {
    total_revenue: { value: 30000, previous_value: 0, change: null },
    total_orders: { value: 2, previous_value: 1, change: 100 },
    total_receipts: { value: 15000, previous_value: 0, change: null },
    total_customers: { value: 0, previous_value: 0, change: null },
    low_stock_items: { value: 4, change: null },
  },
  action_counts: { open_orders: 6, low_stock_items: 4, low_stock_threshold: 10, open_reconciliations: 1 },
  revenue_trend: [{ date: "2026-12-15", revenue: 30000, orders: 2 }],
  customer_trend: [],
  status_counts: { open: 1, cancelled: 1 },
  recent_orders: [{ id: 1, order_number: "ORD-1", customer_name: "Fixture", payment_method: "cod", grand_total: 30000, status: "open", created_at: "2026-12-15T17:00:00Z" }],
  top_products: [{ product_name: "Áo", total_sold: 2, revenue: 30000 }],
  measures: {
    window_days: 1, booked_orders: 1, goods_revenue_dong: 30000,
    handover_rule: "goods", refunded_dong: 0,
    real_receipt_dong: 15000, cod_remitted_dong: 10000, bank_received_dong: 5000,
    sandbox_received_dong: 75000, sandbox_excluded_from_real: true, sandbox_orders: 1,
    cod_pending_remittance_dong: 30000, open_reconciliations: 1, legacy_unmeasured_orders: 0,
    undated_delivered_orders: 0, tax_status: "unconfigured",
  },
};

beforeEach(() => {
  vi.resetAllMocks();
  access.can = () => true;
  vi.mocked(api.get).mockResolvedValue({ data: report });
});
afterEach(cleanup);

describe("merchant overview", () => {
  it("prioritizes current actions, then period metrics and lastly recent activity with actual action URLs", async () => {
    render(<DashboardPageContent />, { wrapper: QueryWrapper });
    await screen.findByRole("heading", { name: "Cần xử lý ngay" });
    const headings = screen.getAllByRole("region").map((el) => el.getAttribute("aria-labelledby")).filter(Boolean);
    expect(headings.slice(0, 3)).toEqual(["dashboard-actions-heading", "dashboard-performance-heading", "dashboard-recent-heading"]);
    const actions = screen.getByRole("region", { name: "Cần xử lý ngay" });
    expect(within(actions).getByRole("link", { name: /Đơn chờ xử lý/ }).getAttribute("href")).toBe("/admin/orders?status=open");
    expect(within(actions).getByRole("link", { name: /Tồn kho thấp/ }).getAttribute("href")).toBe("/admin/inventory?low_stock=1");
    expect(within(actions).getByRole("link", { name: /Đối soát đang mở/ }).getAttribute("href")).toBe("/admin/payments/reconciliations?status=open");
    expect(within(actions).getByRole("link", { name: /Xem đơn cần đối soát/ }).getAttribute("href")).toBe("/admin/orders?cod_pending_remittance=1");
    const period = screen.getByRole("region", { name: "Kết quả theo kỳ" });
    expect(within(period).getAllByText("Mới phát sinh")).toHaveLength(2);
    expect(within(period).getByText("Không phát sinh")).toBeTruthy();
    expect(within(period).getByText("+100%")).toBeTruthy();
    expect(within(period).getByText(/So sánh với 14\/12\/2026/)).toBeTruthy();
    expect(screen.getByText("16/12/2026")).toBeTruthy();
  });

  it("supports quick date presets in VN time without changing the current-work scope", async () => {
    render(<DashboardPageContent />, { wrapper: QueryWrapper });
    await screen.findByRole("heading", { name: "Cần xử lý ngay" });
    fireEvent.click(screen.getByRole("button", { name: "7 ngày" }));
    const today = vietnamTodayIso();
    await waitFor(() => expect(api.get).toHaveBeenCalledWith("/admin/dashboard", expect.objectContaining({ params: { from: addDaysIso(today, -6), to: today, group_by: "day" } })));
    expect(await screen.findByRole("heading", { name: "Cần xử lý ngay" })).toBeTruthy();
  });

  it("keeps aggregate reporting while hiding unavailable links for staff", async () => {
    access.can = () => false;
    render(<DashboardPageContent />, { wrapper: QueryWrapper });
    const actions = await screen.findByRole("region", { name: "Cần xử lý ngay" });
    expect(within(actions).getByText("Đơn chờ xử lý")).toBeTruthy();
    expect(within(actions).queryByRole("link")).toBeNull();
    expect(screen.queryByRole("link", {name: "ORD-1"})).toBeNull();
  });
});
