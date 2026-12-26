import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import PlatformInvoicesPage from "@/app/(app)/superadmin/invoices/page";
import SuperAdminTransactionsPage from "@/app/(app)/superadmin/transactions/page";
import { SuperAdminAccessProvider } from "@/components/superadmin/SuperAdminAccess";
import { invoiceTransactionsHref, platformInvoiceHref } from "@/lib/superadmin/billingLinks";
import { QueryWrapper, createSuperAdminAccess } from "../../support/test-utils";

const state = vi.hoisted(() => ({ search: "" }));
vi.mock("next/navigation", () => ({ useSearchParams: () => new URLSearchParams(state.search) }));
vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

const invoice = { id: 10, invoice_number: "INV-001", amount: "199000", status: "paid", tenant: { id: "shop-a", name: "Shop A" }, plan: { id: 1, name: "Basic" }, billing_start: null, billing_end: null, paid_at: null, created_at: null };
const otherInvoice = { ...invoice, id: 11, invoice_number: "INV-002" };
const tx = { id: 101, tenant_id: "shop-a", platform_invoice_id: 10, type: "payment", status: "succeeded", amount: "199000", external_id: "TX-EXACT", environment: "sandbox" };
const wrongTx = { ...tx, id: 102, platform_invoice_id: 11, external_id: "TX-OTHER" };
const caseRow = { id: 31, tenant_id: "shop-a", platform_invoice_id: 10, event_id: "EVENT-EXACT", issue: "underpaid", status: "open" };
const wrongCase = { ...caseRow, id: 32, platform_invoice_id: 11, event_id: "EVENT-OTHER" };

function renderPage(page: "invoices" | "transactions", permissions = ["billing.view"]) {
  return render(
    <QueryWrapper>
      <SuperAdminAccessProvider initialAccess={createSuperAdminAccess({ permissions })}>
        {page === "invoices" ? <PlatformInvoicesPage /> : <SuperAdminTransactionsPage />}
      </SuperAdminAccessProvider>
    </QueryWrapper>,
  );
}

function hrefOf(link: HTMLElement): string {
  const href = link.getAttribute("href");
  expect(href).toBeTruthy();
  return href!;
}

function setSearch(href: string) {
  state.search = new URL(href, "http://localhost").search;
}

function expectParams(url: string, params: Record<string, string | number>) {
  expect(api.get).toHaveBeenCalledWith(url, expect.objectContaining({ params: expect.objectContaining(params) }));
}

beforeEach(() => {
  state.search = "";
  vi.resetAllMocks();
  vi.mocked(api.get).mockImplementation(async (url: string, config) => {
    const params = (config?.params ?? {}) as Record<string, unknown>;
    if (url === "/superadmin/invoices") {
      return { data: { data: [invoice, otherInvoice].filter(row =>
        (!params.invoice_id || String(row.id) === String(params.invoice_id)) &&
        (!params.tenant_id || row.tenant.id === params.tenant_id)) } } as never;
    }
    if (url === "/superadmin/transactions") {
      return { data: { data: [tx, wrongTx].filter(row =>
        (!params.platform_invoice_id || String(row.platform_invoice_id) === String(params.platform_invoice_id)) &&
        (!params.transaction_id || String(row.id) === String(params.transaction_id)) &&
        (!params.tenant_id || row.tenant_id === params.tenant_id)) } } as never;
    }
    if (url === "/superadmin/billing/reconciliation") {
      return { data: { data: [caseRow, wrongCase].filter(row =>
        (!params.platform_invoice_id || String(row.platform_invoice_id) === String(params.platform_invoice_id)) &&
        (!params.reconciliation_id || String(row.id) === String(params.reconciliation_id)) &&
        (!params.tenant_id || row.tenant_id === params.tenant_id)) } } as never;
    }
    if (url === "/superadmin/invoices/10/reconcile") {
      return { data: { data: {
        invoice, totals: {}, status: "matched",
        transactions: [tx, { ...tx, id: 999, tenant_id: "shop-b", external_id: "WRONG-ASSOCIATION" }],
        reconciliation_cases: [caseRow, { ...caseRow, id: 999, tenant_id: "shop-b" }],
      } } } as never;
    }
    if (url === "/superadmin/transactions/101") return { data: { data: tx } } as never;
    throw new Error(`Unexpected GET ${url}`);
  });
});
afterEach(cleanup);

describe("exact billing navigation", () => {
  it("navigates invoice → exact SaaS transactions and reconciliations, then back to the exact invoice", async () => {
    renderPage("invoices");
    const number = await screen.findByText("INV-001");
    const forward = within(number.closest("tr")!).getByRole("link", { name: "Giao dịch" });
    const forwardHref = hrefOf(forward);
    expect(forwardHref).toBe("/superadmin/transactions?platform_invoice_id=10&tenant_id=shop-a");
    cleanup();
    setSearch(forwardHref);
    renderPage("transactions");
    await screen.findByText("TX-EXACT");
    await screen.findByText(/EVENT-EXACT/);
    expect(screen.queryByText("TX-OTHER")).toBeNull();
    expect(screen.queryByText(/EVENT-OTHER/)).toBeNull();
    expectParams("/superadmin/transactions", { tenant_id: "shop-a", platform_invoice_id: "10" });
    expectParams("/superadmin/billing/reconciliation", { tenant_id: "shop-a", platform_invoice_id: "10" });
    const inverseHref = hrefOf(screen.getByRole("link", { name: "#10" }));
    expect(inverseHref).toBe("/superadmin/invoices?invoice_id=10&tenant_id=shop-a");
    expect(hrefOf(screen.getByRole("link", { name: "Hóa đơn #10" }))).toBe(inverseHref);
    cleanup();
    setSearch(inverseHref);
    renderPage("invoices");
    await screen.findByText("INV-001");
    expect(screen.queryByText("INV-002")).toBeNull();
    expectParams("/superadmin/invoices", { tenant_id: "shop-a", invoice_id: "10" });
    expect(hrefOf(screen.getByRole("link", { name: "Bỏ lọc hóa đơn" }))).toBe("/superadmin/invoices?tenant_id=shop-a");
    expect(hrefOf(screen.getByRole("link", { name: "Bỏ lọc cửa hàng" }))).toBe("/superadmin/invoices?invoice_id=10");
  });

  it("links the actual transaction and reconciliation case in the invoice dialog, with no link for a mismatched tenant", async () => {
    renderPage("invoices");
    const number = await screen.findByText("INV-001");
    fireEvent.click(within(number.closest("tr")!).getByRole("button", { name: "Đối soát" }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("TX-EXACT")).toBeTruthy();
    const txHref = hrefOf(within(dialog).getByRole("link", { name: "TX-EXACT" }));
    expect(txHref).toBe("/superadmin/transactions?platform_invoice_id=10&tenant_id=shop-a&transaction_id=101");
    const caseHref = hrefOf(within(dialog).getByRole("link", { name: "Vụ đối soát #31" }));
    expect(caseHref).toBe("/superadmin/transactions?platform_invoice_id=10&tenant_id=shop-a&reconciliation_id=31#billing-reconciliation");
    expect(within(dialog).queryByRole("link", { name: "WRONG-ASSOCIATION" })).toBeNull();
    expect(within(dialog).queryByRole("link", { name: "Vụ đối soát #999" })).toBeNull();
    cleanup();
    setSearch(txHref);
    renderPage("transactions");
    await screen.findByText("TX-EXACT");
    expectParams("/superadmin/transactions", { platform_invoice_id: "10", transaction_id: "101", tenant_id: "shop-a" });
    expect(hrefOf(screen.getByRole("link", { name: "Bỏ lọc giao dịch" }))).toContain("platform_invoice_id=10");
    fireEvent.click(screen.getByRole("button", { name: /^Chi tiết$/ }));
    const detail = await screen.findByRole("dialog");
    expect(hrefOf(await within(detail).findByRole("link", { name: "#10" }))).toBe("/superadmin/invoices?invoice_id=10&tenant_id=shop-a");
    cleanup();
    setSearch(caseHref);
    renderPage("transactions");
    await screen.findByText(/EVENT-EXACT/);
    expectParams("/superadmin/billing/reconciliation", { platform_invoice_id: "10", reconciliation_id: "31", tenant_id: "shop-a" });
    expect(hrefOf(screen.getByRole("link", { name: "Bỏ lọc vụ đối soát" }))).toContain("platform_invoice_id=10");
    expect(screen.queryByText(/EVENT-OTHER/)).toBeNull();
  });

  it("does not request data from deep links without billing.view", async () => {
    setSearch("/superadmin/invoices?invoice_id=10&tenant_id=shop-a");
    renderPage("invoices", ["platform.view"]);
    expect(await screen.findByText(/Bạn không có quyền xem hóa đơn/)).toBeTruthy();
    expect(api.get).not.toHaveBeenCalled();
    cleanup();
    setSearch("/superadmin/transactions?platform_invoice_id=10&tenant_id=shop-a&reconciliation_id=31");
    renderPage("transactions", ["platform.view"]);
    expect(await screen.findByText(/Bạn không có quyền xem giao dịch/)).toBeTruthy();
    expect(api.get).not.toHaveBeenCalled();
  });

  it("builds no misleading links for an invalid ID or orphaned tenant", () => {
    for (const id of [0, -1, 1.5, "0", "10abc", "1e4", "javascript:alert(1)", Number.MAX_SAFE_INTEGER + 1]) {
      expect(platformInvoiceHref(id, "shop-a")).toBeNull();
      expect(invoiceTransactionsHref(id, "shop-a")).toBeNull();
    }
    expect(platformInvoiceHref(10, null)).toBeNull();
    expect(invoiceTransactionsHref(10, "shop-a", { transactionId: "invalid" })).toBeNull();
    expect(invoiceTransactionsHref(10, "shop-a", { reconciliationId: 0 })).toBeNull();
    expect(platformInvoiceHref(10, "shop & a")).toBe("/superadmin/invoices?invoice_id=10&tenant_id=shop+%26+a");
  });
});
