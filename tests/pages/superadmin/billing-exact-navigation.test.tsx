import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import PlatformInvoicesPage from "@/app/(app)/superadmin/invoices/page";
import LegacySuperAdminTransactionsPage from "@/app/(app)/superadmin/transactions/page";
import { SuperAdminAccessProvider } from "@/components/superadmin/SuperAdminAccess";
import {
  invoiceTransactionsHref,
  legacyTransactionsHref,
  platformInvoiceHref,
} from "@/lib/superadmin/billingLinks";
import { QueryWrapper, createSuperAdminAccess } from "../../support/test-utils";

const state = vi.hoisted(() => ({ search: "" }));
const nav = vi.hoisted(() => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(state.search),
  redirect: (url: string) => nav.redirect(url),
}));
vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }));

const invoice = {
  id: 10,
  invoice_number: "INV-001",
  amount: "199000",
  status: "paid",
  tenant: { id: "shop-a", name: "Shop A" },
  plan: { id: 1, name: "Basic" },
  billing_start: null,
  billing_end: null,
  paid_at: null,
  created_at: null,
};
const otherInvoice = { ...invoice, id: 11, invoice_number: "INV-002" };
const tx = {
  id: 101,
  tenant_id: "shop-a",
  platform_invoice_id: 10,
  type: "payment",
  status: "succeeded",
  amount: "199000",
  external_id: "TX-EXACT",
  environment: "sandbox",
  gateway: "sepay_sandbox",
  created_at: "2026-12-01T10:00:00Z",
};
const refundTx = {
  ...tx,
  id: 103,
  type: "refund",
  amount: "50000",
  external_id: "TX-REFUND",
  created_at: "2026-12-01T11:00:00Z",
};
const wrongTx = { ...tx, id: 102, platform_invoice_id: 11, external_id: "TX-OTHER" };
const wrongShopTx = { ...tx, id: 999, tenant_id: "shop-b", external_id: "WRONG-ASSOCIATION" };
const caseRow = {
  id: 31,
  tenant_id: "shop-a",
  platform_invoice_id: 10,
  event_id: "EVENT-EXACT",
  issue: "underpaid",
  status: "open",
};
const wrongCase = { ...caseRow, id: 32, platform_invoice_id: 11, event_id: "EVENT-OTHER" };
const wrongShopCase = { ...caseRow, id: 999, tenant_id: "shop-b", event_id: "EVENT-WRONG-SHOP" };
const txDetail = {
  ...tx,
  gateway: "sepay_sandbox",
  created_at: "2026-12-01T10:00:00Z",
  payload: { card_number: "****1234", transfer_content: "[masked]" },
};
const preInvoice = {
  id: 20,
  invoice_number: "INV-PRE",
  amount: "99000",
  status: "pending",
  tenant: null,
  plan: { id: 1, name: "Basic" },
  billing_start: null,
  billing_end: null,
  paid_at: null,
  created_at: null,
};
const preTx = {
  id: 201,
  tenant_id: null,
  platform_invoice_id: 20,
  type: "payment",
  status: "succeeded",
  amount: "99000",
  external_id: "TX-PRE",
  environment: "sandbox",
  gateway: "sepay_sandbox",
  created_at: "2026-12-02T09:30:00Z",
};
const preTxWrongShop = { ...preTx, id: 202, tenant_id: "shop-a", external_id: "TX-WRONG-SHOP" };
const preTxOtherInvoice = { ...preTx, id: 203, platform_invoice_id: 21, external_id: "TX-WRONG-INVOICE" };
const preCase = {
  id: 41,
  tenant_id: null,
  platform_invoice_id: 20,
  event_id: "EVENT-PRE",
  issue: "underpaid",
  status: "open",
};
const preCaseWrongShop = { ...preCase, id: 42, tenant_id: "shop-a", event_id: "EVENT-WRONG-SHOP" };
const preTxDetail = { ...preTx, payload: { reference: "****99" } };
function renderPage(permissions = ["billing.view"]) {
  return render(
    <QueryWrapper>
      <SuperAdminAccessProvider initialAccess={createSuperAdminAccess({ permissions })}>
        <PlatformInvoicesPage />
      </SuperAdminAccessProvider>
    </QueryWrapper>,
  );
}

function hrefOf(link: HTMLElement): string {
  const href = link.getAttribute("href");
  expect(href).toBeTruthy();
  return href!;
}

function expectParams(url: string, params: Record<string, string | number>) {
  expect(api.get).toHaveBeenCalledWith(
    url,
    expect.objectContaining({ params: expect.objectContaining(params) }),
  );
}

beforeEach(() => {
  state.search = "";
  vi.resetAllMocks();
  vi.mocked(api.get).mockImplementation(async (url: string, config) => {
    const params = (config?.params ?? {}) as Record<string, unknown>;
    if (url === "/superadmin/invoices") {
      return {
        data: {
          data: [invoice, otherInvoice, preInvoice].filter(
            (row) =>
              (!params.invoice_id || String(row.id) === String(params.invoice_id)) &&
              (!params.tenant_id || row.tenant?.id === params.tenant_id),
          ),
        },
      } as never;
    }
    if (url === "/superadmin/invoices/10/reconcile") {
      return {
        data: {
          data: {
            invoice,
            totals: { payments: "199000", refunds: "0", net: "199000" },
            status: "matched",
            transactions: [tx, refundTx, wrongTx, wrongShopTx],
            reconciliation_cases: [caseRow, wrongCase, wrongShopCase],
          },
        },
      } as never;
    }
    if (url === "/superadmin/invoices/20/reconcile") {
      return {
        data: {
          data: {
            invoice: preInvoice,
            totals: { payments: "99000", refunds: "0", net: "99000" },
            status: "awaiting_payment",
            transactions: [preTx, preTxWrongShop, preTxOtherInvoice],
            reconciliation_cases: [preCase, preCaseWrongShop],
          },
        },
      } as never;
    }
    if (url === "/superadmin/transactions/101") {
      return { data: { data: txDetail } } as never;
    }
    if (url === "/superadmin/transactions/201") {
      return { data: { data: preTxDetail } } as never;
    }
    if (url === "/superadmin/billing/reconciliation") {
      return { data: { data: [] } } as never;
    }
    throw new Error(`Unexpected GET ${url}`);
  });
});
afterEach(cleanup);
describe("invoice-only billing navigation", () => {
  it("filters invoices by exact context and opens accessible invoice details from the row", async () => {
    state.search = "tenant_id=shop-a&invoice_id=10";
    renderPage();

    const number = await screen.findByText("INV-001");
    expect(screen.getByRole("heading", { level: 1, name: "Hóa đơn nền tảng" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Hóa đơn & giao dịch" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Lịch sử giao dịch" })).toBeNull();
    expectParams("/superadmin/invoices", { tenant_id: "shop-a", invoice_id: "10" });

    fireEvent.click(within(number.closest("tr")!).getByRole("button", { name: "Chi tiết" }));
    const dialog = await screen.findByRole("dialog", { name: "Chi tiết hóa đơn INV-001" });
    expect(await within(dialog).findByRole("heading", { name: "Lịch sử giao dịch" })).toBeTruthy();
    expect(within(dialog).getByRole("heading", { name: "Lịch sử đối soát" })).toBeTruthy();
    expect(within(dialog).getByText("Thanh toán")).toBeTruthy();
    expect(within(dialog).getByText("Hoàn phí")).toBeTruthy();
    expect(dialog.textContent).toContain("Thời gian:");

    const txLink = await within(dialog).findByRole("link", { name: "TX-EXACT" });
    expect(hrefOf(txLink)).toBe(
      "/superadmin/invoices?invoice_id=10&tenant_id=shop-a&transaction_id=101",
    );
    const caseLink = within(dialog).getByRole("link", { name: "Vụ đối soát #31" });
    expect(hrefOf(caseLink)).toBe(
      "/superadmin/invoices?invoice_id=10&tenant_id=shop-a&reconciliation_id=31",
    );
    expect(within(dialog).queryByText("WRONG-ASSOCIATION")).toBeNull();
    expect(within(dialog).queryByText("TX-OTHER")).toBeNull();
    expect(within(dialog).queryByText(/Vụ đối soát #999/)).toBeNull();
    expect(api.get).not.toHaveBeenCalledWith("/superadmin/transactions/101");

    fireEvent.click(txLink);
    expect(await within(dialog).findByText(/Payload \(đã che dữ liệu nhạy cảm\)/)).toBeTruthy();
    expect((await within(dialog).findAllByText(/card_number/)).length).toBeGreaterThan(0);
    expect(dialog.querySelector("pre")?.textContent).toContain("****1234");
    expect(txLink.getAttribute("aria-current")).toBe("true");
    expect(api.get).toHaveBeenCalledWith("/superadmin/transactions/101");
    expect(screen.getAllByRole("dialog")).toHaveLength(1);

    fireEvent.click(caseLink);
    expect(caseLink.getAttribute("aria-current")).toBe("true");
    expect(within(dialog).queryByText(/Payload \(đã che dữ liệu nhạy cảm\)/)).toBeNull();
  });
  it("opens invoice details and selects the exact transaction from a deep link", async () => {
    state.search = "tenant_id=shop-a&invoice_id=10&transaction_id=101";
    renderPage();

    const dialog = await screen.findByRole("dialog", { name: "Chi tiết hóa đơn INV-001" });
    expect(await within(dialog).findByText(/Payload \(đã che dữ liệu nhạy cảm\)/)).toBeTruthy();
    expect(dialog.querySelector("pre")?.textContent).toContain("****1234");
    const txLink = within(dialog).getByRole("link", { name: "TX-EXACT" });
    expect(txLink.getAttribute("aria-current")).toBe("true");
    expect(within(dialog).queryByText("WRONG-ASSOCIATION")).toBeNull();
    expect(within(dialog).queryByText("TX-OTHER")).toBeNull();
    expect(within(dialog).queryByText(/Vụ đối soát #999/)).toBeNull();
    expectParams("/superadmin/invoices", { tenant_id: "shop-a", invoice_id: "10" });
    expect(api.get).toHaveBeenCalledWith("/superadmin/transactions/101");
    expect(api.get).not.toHaveBeenCalledWith("/superadmin/transactions/999");
    expect(screen.getAllByRole("dialog")).toHaveLength(1);
  });
  it("selects the exact reconciliation case from a deep link", async () => {
    state.search = "tenant_id=shop-a&invoice_id=10&reconciliation_id=31";
    renderPage();

    const dialog = await screen.findByRole("dialog", { name: "Chi tiết hóa đơn INV-001" });
    const caseLink = await within(dialog).findByRole("link", { name: "Vụ đối soát #31" });
    expect(caseLink.getAttribute("aria-current")).toBe("true");
    expect(caseLink.closest("li")?.getAttribute("aria-current")).toBe("true");
    expect(within(dialog).queryByText(/Vụ đối soát #32/)).toBeNull();
    expect(within(dialog).queryByText(/Vụ đối soát #999/)).toBeNull();
    expect(api.get).not.toHaveBeenCalledWith("/superadmin/transactions/101");
  });

  it("does not select or fetch associations that belong to another shop", async () => {
    state.search = "tenant_id=shop-a&invoice_id=10&transaction_id=999";
    renderPage();

    const dialog = await screen.findByRole("dialog", { name: "Chi tiết hóa đơn INV-001" });
    await within(dialog).findByRole("heading", { name: "Lịch sử giao dịch" });
    expect(within(dialog).queryByText("WRONG-ASSOCIATION")).toBeNull();
    expect(within(dialog).queryByRole("link", { name: /WRONG-ASSOCIATION/ })).toBeNull();
    expect(within(dialog).queryByText(/Vụ đối soát #999/)).toBeNull();
    expect(within(dialog).queryByText(/Payload \(đã che dữ liệu nhạy cảm\)/)).toBeNull();
    expect(api.get).not.toHaveBeenCalledWith("/superadmin/transactions/999");
  });

  it("does not request data or open details without billing.view", async () => {
    state.search = "tenant_id=shop-a&invoice_id=10&transaction_id=101";
    renderPage(["platform.view"]);

    expect(
      await screen.findByRole("heading", { level: 1, name: "Hóa đơn nền tảng" }),
    ).toBeTruthy();
    expect(screen.getByText(/Bạn không có quyền xem hóa đơn nền tảng/)).toBeTruthy();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(api.get).not.toHaveBeenCalled();
  });
  it("maps legacy /superadmin/transactions links to invoice context and exact selection", () => {
    expect(legacyTransactionsHref({})).toBe("/superadmin/invoices");
    expect(legacyTransactionsHref({ tenant_id: "shop-a" })).toBe(
      "/superadmin/invoices?tenant_id=shop-a",
    );
    expect(
      legacyTransactionsHref({
        tenant_id: "shop-a",
        platform_invoice_id: "10",
        transaction_id: "101",
      }),
    ).toBe("/superadmin/invoices?tenant_id=shop-a&invoice_id=10&transaction_id=101");
    expect(
      legacyTransactionsHref({
        tenant_id: "shop-a",
        invoice_id: "11",
        reconciliation_id: "31",
      }),
    ).toBe("/superadmin/invoices?tenant_id=shop-a&invoice_id=11&reconciliation_id=31");
    expect(
      legacyTransactionsHref({
        tenant_id: "shop-a",
        platform_invoice_id: "bad",
        transaction_id: "0",
        reconciliation_id: "-2",
      }),
    ).toBe("/superadmin/invoices?tenant_id=shop-a");
    expect(
      legacyTransactionsHref(
        new URLSearchParams("tenant_id=shop-a&platform_invoice_id=10&reconciliation_id=31"),
      ),
    ).toBe("/superadmin/invoices?tenant_id=shop-a&invoice_id=10&reconciliation_id=31");
    expect(
      legacyTransactionsHref({
        platform_invoice_id: ["10", "11"],
        transaction_id: "101",
      }),
    ).toBe("/superadmin/invoices?invoice_id=10&transaction_id=101");
  });

  it("redirects the legacy transactions route to the invoice page", async () => {
    await expect(
      LegacySuperAdminTransactionsPage({
        searchParams: Promise.resolve({
          tenant_id: "shop-a",
          platform_invoice_id: "10",
          transaction_id: "101",
        }),
      }),
    ).rejects.toThrow(
      "REDIRECT:/superadmin/invoices?tenant_id=shop-a&invoice_id=10&transaction_id=101",
    );
    expect(nav.redirect).toHaveBeenCalledWith(
      "/superadmin/invoices?tenant_id=shop-a&invoice_id=10&transaction_id=101",
    );
  });
  it("legacy transaction deep link lands on invoices and selects the exact transaction", async () => {
    state.search = new URL(
      legacyTransactionsHref({
        tenant_id: "shop-a",
        platform_invoice_id: "10",
        transaction_id: "101",
      }),
      "http://localhost",
    ).search;
    renderPage();

    const dialog = await screen.findByRole("dialog", { name: "Chi tiết hóa đơn INV-001" });
    expect(await within(dialog).findByText(/Payload \(đã che dữ liệu nhạy cảm\)/)).toBeTruthy();
    expect(
      within(dialog).getByRole("link", { name: "TX-EXACT" }).getAttribute("aria-current"),
    ).toBe("true");
  });

  it("builds tenant-scoped invoice links and rejects invalid or orphaned IDs", () => {
    expect(platformInvoiceHref(10, "shop & a")).toBe(
      "/superadmin/invoices?invoice_id=10&tenant_id=shop+%26+a",
    );
    expect(invoiceTransactionsHref(10, "shop-a")).toBe(
      "/superadmin/invoices?invoice_id=10&tenant_id=shop-a",
    );
    expect(invoiceTransactionsHref(10, "shop-a", { transactionId: 101 })).toBe(
      "/superadmin/invoices?invoice_id=10&tenant_id=shop-a&transaction_id=101",
    );
    expect(invoiceTransactionsHref(10, "shop-a", { reconciliationId: 31 })).toBe(
      "/superadmin/invoices?invoice_id=10&tenant_id=shop-a&reconciliation_id=31",
    );
    for (const id of [0, -1, 1.5, "0", "10abc", "1e4", "javascript:alert(1)", Number.MAX_SAFE_INTEGER + 1]) {
      expect(platformInvoiceHref(id, "shop-a")).toBeNull();
      expect(invoiceTransactionsHref(id, "shop-a")).toBeNull();
    }
    expect(platformInvoiceHref(10, null)).toBeNull();
    expect(invoiceTransactionsHref(10, "  ")).toBeNull();
    expect(invoiceTransactionsHref(10, "shop-a", { transactionId: "invalid" })).toBeNull();
    expect(invoiceTransactionsHref(10, "shop-a", { reconciliationId: 0 })).toBeNull();
  });

  it("mounts scoped billing operations only after expanding the toggle", async () => {
    state.search = "tenant_id=shop-a&invoice_id=10";
    renderPage(["billing.view"]);
    await screen.findByText("INV-001");
    expect(api.get).not.toHaveBeenCalledWith("/superadmin/billing/reconciliation", expect.anything());
    const toggle = screen.getByRole("button", { name: "Đối soát & sự kiện thanh toán sandbox" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("heading", { name: "Đối soát & sự kiện thanh toán sandbox" })).toBeNull();
    fireEvent.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(await screen.findByRole("heading", { name: "Đối soát & sự kiện thanh toán sandbox" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Gửi sự kiện sandbox" })).toBeNull();
    await waitFor(() =>
      expect(api.get).toHaveBeenCalledWith("/superadmin/billing/reconciliation", {
        params: { tenant_id: "shop-a", platform_invoice_id: "10" },
      }),
    );
    fireEvent.click(toggle);
    expect(screen.queryByRole("heading", { name: "Đối soát & sự kiện thanh toán sandbox" })).toBeNull();
  });
  it("refetches invoices after billing operations processes a sandbox event", async () => {
    state.search = "tenant_id=shop-a&invoice_id=10";
    vi.mocked(api.post).mockResolvedValue({ data: { data: { outcome: "processed" } } } as never);
    renderPage(["billing.view", "billing.manage"]);
    await screen.findByText("INV-001");
    const invoiceCalls = () =>
      vi.mocked(api.get).mock.calls.filter(([url]) => url === "/superadmin/invoices").length;
    const before = invoiceCalls();
    fireEvent.click(screen.getByRole("button", { name: "Đối soát & sự kiện thanh toán sandbox" }));
    await screen.findByRole("heading", { name: "Đối soát & sự kiện thanh toán sandbox" });
    fireEvent.click(screen.getByRole("button", { name: "Gửi sự kiện sandbox" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(dialog.querySelector("#sandbox-event-invoice") as HTMLInputElement, { target: { value: "10" } });
    fireEvent.change(dialog.querySelector("#sandbox-event-amount") as HTMLInputElement, { target: { value: "199000" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Gửi sự kiện sandbox" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(invoiceCalls()).toBeGreaterThan(before));
  });
  it("allows inline expansion for transactions on an invoice without a tenant", async () => {
    state.search = "invoice_id=20";
    renderPage();
    const number = await screen.findByText("INV-PRE");
    fireEvent.click(within(number.closest("tr")!).getByRole("button", { name: "Chi tiết" }));
    const dialog = await screen.findByRole("dialog", { name: "Chi tiết hóa đơn INV-PRE" });
    expect(await within(dialog).findByRole("heading", { name: "Lịch sử giao dịch" })).toBeTruthy();
    expect(within(dialog).queryByText("TX-WRONG-SHOP")).toBeNull();
    expect(within(dialog).queryByText("TX-WRONG-INVOICE")).toBeNull();
    expect(within(dialog).getByText("Thanh toán")).toBeTruthy();
    expect(dialog.textContent).toContain("Thời gian:");
    const button = within(dialog).getByRole("button", { name: "TX-PRE" });
    expect(within(dialog).queryByRole("link", { name: "TX-PRE" })).toBeNull();
    expect(button.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(await within(dialog).findByText(/Payload \(đã che dữ liệu nhạy cảm\)/)).toBeTruthy();
    expect(within(dialog).getByText(/reference/)).toBeTruthy();
    expect(within(dialog).queryByRole("link", { name: "#20" })).toBeNull();
    expect(api.get).toHaveBeenCalledWith("/superadmin/transactions/201");
    expect(api.get).not.toHaveBeenCalledWith("/superadmin/transactions/202");
    expect(api.get).not.toHaveBeenCalledWith("/superadmin/transactions/203");
  });
  it("selects exact transaction and reconciliation context for an invoice without a tenant", async () => {
    state.search = "invoice_id=20&transaction_id=201";
    renderPage();
    const dialog = await screen.findByRole("dialog", { name: "Chi tiết hóa đơn INV-PRE" });
    expect(await within(dialog).findByText(/Payload \(đã che dữ liệu nhạy cảm\)/)).toBeTruthy();
    expect(within(dialog).getByRole("button", { name: "TX-PRE" }).getAttribute("aria-expanded")).toBe("true");
    expect(api.get).toHaveBeenCalledWith("/superadmin/transactions/201");
    expect(within(dialog).queryByText("TX-WRONG-SHOP")).toBeNull();
    cleanup();

    state.search = "invoice_id=20&reconciliation_id=41";
    renderPage();
    const caseDialog = await screen.findByRole("dialog", { name: "Chi tiết hóa đơn INV-PRE" });
    const caseText = await within(caseDialog).findByText("Vụ đối soát #41");
    expect(caseText.closest("li")?.getAttribute("aria-current")).toBe("true");
    expect(within(caseDialog).queryByText(/Vụ đối soát #42/)).toBeNull();
  });});
