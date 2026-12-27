import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SuperAdminAccessProvider } from "@/components/superadmin/SuperAdminAccess";
import api from "@/lib/api";
import PlatformInvoicesPage from "@/app/(app)/superadmin/invoices/page";
import PaymentsPage from "@/features/superadmin/payments/PaymentsPage";
import SubscriptionsList from "@/features/superadmin/subscriptions/SubscriptionsList";
import { QueryWrapper, createSuperAdminAccess } from "../../support/test-utils";

vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams() }));
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() } }));

const tenant = { id: "shop-a", name: "Shop A", status: "active" };
const plan = { id: 1, name: "Basic" };
const paidInvoice = {
  id: 10, invoice_number: "INV-001", status: "paid", amount: "199000",
  billing_start: "2026-12-01", billing_end: "2026-12-31",
  created_at: "2026-12-01T09:00:00Z", paid_at: "2026-12-01T10:00:00Z",
  refunded_amount: 0, tenant, plan, is_sandbox: true,
};
const pendingInvoice = { ...paidInvoice, id: 11, invoice_number: "INV-002", status: "pending", expires_at: new Date(Date.now() + 15 * 60_000).toISOString(), paid_at: null };
const paymentRow = {
  tenant, available: true, connection: { connected: true, bank_name: "MB", account_last_four: "1234" },
  stats: { bank_payments_total: 5, bank_payments_paid: 3, bank_payments_amount_dong: 450000, webhook_failures: 1 },
};
const unmatchedRow = {
  id: 31, issue: "unmatched_reference", transaction_id: "TX-31", source: "bank_hub_ipn",
  expected_dong: 240000, received_dong: 230000, account_matches_shop: false,
  received_account_last4: "9999", status: "open", created_at: "2026-12-18T10:00:00Z",
};
const subscription = { id: 55, status: "active", starts_at: "2026-12-01", expires_at: "2027-01-01", tenant, plan };

let compact = true;
const listeners = new Set<() => void>();
const setCompact = (value: boolean) => {
  act(() => {
    compact = value;
    listeners.forEach((listener) => listener());
  });
};

function renderWithAccess(children: React.ReactNode, permissions?: string[]) {
  return render(
    <SuperAdminAccessProvider initialAccess={createSuperAdminAccess(permissions ? { permissions } : {})}>
      {children}
    </SuperAdminAccessProvider>,
    { wrapper: QueryWrapper },
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  compact = true;
  listeners.clear();
  vi.stubGlobal("matchMedia", vi.fn(() => ({
    get matches() { return compact; },
    media: "(max-width: 1023px)",
    addEventListener: (_type: string, callback: () => void) => listeners.add(callback),
    removeEventListener: (_type: string, callback: () => void) => listeners.delete(callback),
  })));
  vi.mocked(api.get).mockImplementation(async (url: string) => {
    if (url === "/superadmin/invoices") return { data: { data: [paidInvoice, pendingInvoice] } };
    if (url === "/superadmin/invoices/10/reconcile") {
      return { data: { data: {
        invoice: { ...paidInvoice, environment: "sandbox", refunded_amount: "0.00" },
        status: "matched",
      } } };
    }
    if (url === "/superadmin/payment-monitoring") return { data: { data: { tenants: [paymentRow], partial: false } } };
    if (url === "/superadmin/payments/unmatched") return { data: { data: [unmatchedRow] } };
    if (url.startsWith("/superadmin/payment-monitoring/")) return { data: { data: paymentRow } };
    if (url === "/superadmin/subscriptions") return { data: { data: [subscription] } };
    if (url === "/superadmin/tenants/shop-a/subscriptions") return { data: { data: [subscription] } };
    if (url === "/superadmin/plans") return { data: { data: [plan] } };
    throw new Error("Unexpected GET " + url);
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const subscriptions = <SubscriptionsList initialFilter="all" initialPlanId="" initialStatus="" />;

function expand(card: HTMLElement) {
  const details = card.querySelector("details");
  const summary = details?.querySelector("summary");
  if (!details || !summary) throw new Error("Missing mobile details");
  fireEvent.click(summary);
  expect(details.open).toBe(true);
  return within(details);
}

describe("superadmin compact finance lists", () => {
  it("shows invoice identity/status/amount and opens all actions for the correct invoice", async () => {
    renderWithAccess(<PlatformInvoicesPage />);
    const cards = await screen.findByTestId("mobile-resource-list");
    const [paid, pending] = within(cards).getAllByRole("listitem");
    expect(screen.queryByRole("table")).toBeNull();
    expect(within(paid).getByText("INV-001")).toBeTruthy();
    expect(within(paid).getByText(/199\.000/)).toBeTruthy();
    expect(within(paid).getByText("Đã thanh toán")).toBeTruthy();
    expect(within(pending).getByText("INV-002")).toBeTruthy();
    expect(within(pending).getByText("Chờ thanh toán")).toBeTruthy();
    const paidActions = expand(paid);
    expect(paidActions.getByRole("button", { name: "Tải PDF hóa đơn INV-001" })).toBeTruthy();
    expect(paidActions.queryByRole("button", { name: /Hoàn phí/i })).toBeNull();
    expect(paidActions.queryByRole("button", { name: "Hủy hóa đơn" })).toBeNull();
    fireEvent.click(paidActions.getByRole("button", { name: "Chi tiết" }));
    const invoiceDetail = screen.getByRole("dialog", { name: "Chi tiết hóa đơn INV-001" });
    expect(await within(invoiceDetail).findByRole("button", { name: "Ghi nhận hoàn phí" })).toBeTruthy();
    fireEvent.click(within(invoiceDetail).getByRole("button", { name: "Đóng" }));
    const pendingActions = expand(pending);
    expect(pendingActions.queryByRole("button", { name: "Hướng dẫn thanh toán" })).toBeNull();
    expect(pendingActions.queryByRole("button", { name: "Thanh toán sandbox" })).toBeNull();
    fireEvent.click(pendingActions.getByRole("button", { name: "Hủy hóa đơn" }));
    expect(within(screen.getByRole("dialog")).getByText("Hủy hóa đơn INV-002")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("keeps invoice read-only permissions and switches desktop/mobile without duplicate controls", async () => {
    renderWithAccess(<PlatformInvoicesPage />, ["billing.view"]);
    const cards = await screen.findByTestId("mobile-resource-list");
    const paid = within(cards).getAllByRole("listitem")[0];
    const actions = expand(paid);
    expect(actions.getByRole("button", { name: "Tải PDF hóa đơn INV-001" })).toBeTruthy();
    expect(actions.queryByRole("button", { name: /Hoàn phí/i })).toBeNull();
    expect(screen.queryByRole("button", { name: "Tạo hóa đơn" })).toBeNull();
    setCompact(false);
    await waitFor(() => expect(screen.queryByTestId("mobile-resource-list")).toBeNull());
    expect(screen.getByRole("table")).toBeTruthy();
    expect(screen.getAllByRole("button", { name: "Tải PDF hóa đơn INV-001" })).toHaveLength(1);
    setCompact(true);
    await screen.findByTestId("mobile-resource-list");
    expect(screen.queryByRole("table")).toBeNull();
    expect(screen.getAllByText("INV-001")).toHaveLength(1);
  });

  it("shows payment connection and unmatched amounts, reveals masked detail and opens the correct dialog", async () => {
    renderWithAccess(<PaymentsPage />, ["operations.view"]);
    const connections = await screen.findByRole("region", { name: "Danh sách kết nối thanh toán cửa hàng" });
    expect(within(connections).getByText("Shop A")).toBeTruthy();
    expect(within(connections).getByText(/450\.000/)).toBeTruthy();
    expect(within(connections).getByText(/MB ••••1234/)).toBeTruthy();
    const unmatched = await screen.findByRole("region", { name: "Danh sách giao dịch chưa khớp" });
    expect(within(unmatched).getByText("TX-31")).toBeTruthy();
    expect(within(unmatched).getByText(/230\.000/)).toBeTruthy();
    const details = expand(within(unmatched).getByRole("listitem"));
    expect(details.getByText("Không khớp (…9999)")).toBeTruthy();
    expect(screen.queryByRole("table")).toBeNull();
    fireEvent.click(within(connections).getByRole("button", { name: "Chi tiết" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(within(screen.getByRole("dialog")).getByText("Thanh toán cửa hàng: Shop A")).toBeTruthy();
  });

  it("shows subscription ID, status and expiry and opens authorized actions for that subscription", async () => {
    renderWithAccess(subscriptions, ["subscriptions.view", "subscriptions.manage"]);
    const cards = await screen.findByTestId("mobile-resource-list");
    const card = within(cards).getByRole("listitem");
    expect(within(card).getByText("#55")).toBeTruthy();
    expect(within(card).getByText("Basic")).toBeTruthy();
    expect(within(card).getByText("01/01/2027")).toBeTruthy();
    expect(within(card).getByRole("link", { name: "Hóa đơn cửa hàng" }).getAttribute("href")).toContain("tenant_id=shop-a");
    const details = expand(card);
    expect(within(card).getByRole("link", { name: "Shop A" }).getAttribute("href")).toBe("/superadmin/tenants/shop-a");
    expect(details.queryByRole("button", { name: "Đổi gói" })).toBeNull();
    for (const action of ["Gia hạn", "Hủy", "Lịch sử đăng ký 55"]) {
      expect(details.getByRole("button", { name: action })).toBeTruthy();
    }
    fireEvent.click(details.getByRole("button", { name: "Lịch sử đăng ký 55" }));
    expect(screen.getByRole("dialog")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("does not introduce subscription mutations for a viewer", async () => {
    renderWithAccess(subscriptions, ["subscriptions.view"]);
    const card = within(await screen.findByTestId("mobile-resource-list")).getByRole("listitem");
    const details = expand(card);
    expect(details.getByText("01/12/2026")).toBeTruthy();
    expect(details.queryByRole("button", { name: "Đổi gói" })).toBeNull();
    expect(details.queryByRole("button", { name: "Gia hạn" })).toBeNull();
    expect(details.queryByRole("button", { name: "Hủy" })).toBeNull();
  });
});
