import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { SuperAdminAccessProvider } from "@/components/superadmin/SuperAdminAccess";
import PlatformInvoicesPage from "@/app/(app)/superadmin/invoices/page";
import SuperadminSubscriptionsPage from "@/app/(app)/superadmin/subscriptions/page";
import { QueryWrapper, createSuperAdminAccess } from "../../support/test-utils";

const state = vi.hoisted(() => ({ search: "" }));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(state.search),
}));
vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

const plans = [
  { id: 1, name: "Basic" },
  { id: 2, name: "Premium" },
];
const longName = "Cửa hàng Hoa Sen Rất Dài Để Kiểm Tra Việc Xuống Dòng Trên Mọi Kích Thước Màn Hình";
const subscriptions = [
  { id: 55, status: "active", starts_at: "2026-12-01T00:00:00Z", expires_at: "2027-01-01T00:00:00Z", tenant: { id: "shop-a", name: "Shop A" }, plan: { id: 1, name: "Basic" } },
  { id: 56, status: "active", starts_at: "2026-12-02T00:00:00Z", expires_at: "2027-02-01T00:00:00Z", tenant: { id: "shop-b", name: longName }, plan: { id: 2, name: "Premium" } },
];
const invoices = [
  { id: 10, invoice_number: "INV-001", amount: "199000", status: "paid", billing_start: "2026-12-01", billing_end: "2026-12-31", paid_at: "2026-12-01T10:00:00Z", created_at: "2026-12-01T09:00:00Z", tenant: { id: "shop-a", name: "Shop A" }, plan: { id: 1, name: "Basic" } },
  { id: 11, invoice_number: "INV-002", amount: "299000", status: "pending", billing_start: null, billing_end: null, paid_at: null, created_at: "2026-12-02T09:00:00Z", tenant: { id: "shop-b", name: longName }, plan: { id: 2, name: "Premium" } },
];
function matchSearch(query: string, fields: Array<string | null | undefined>) {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return fields.some((field) => (field ?? "").toLowerCase().includes(needle));
}

function pagePayload<T>(rows: T[], page: number, perPage: number, total: number) {
  return {
    data: rows,
    meta: { current_page: page, last_page: Math.max(1, Math.ceil(total / perPage)), per_page: perPage, total },
  };
}

type Params = Record<string, unknown>;
const listCalls = (url: string) =>
  vi
    .mocked(api.get)
    .mock.calls.filter(([calledUrl]) => calledUrl === url)
    .map(([, config]) => (config?.params ?? {}) as Params);

const latestParams = (url: string) => {
  const calls = listCalls(url);
  if (!calls.length) throw new Error(`No calls for ${url}`);
  return calls[calls.length - 1];
};
beforeEach(() => {
  state.search = "";
  vi.resetAllMocks();
  vi.mocked(api.get).mockImplementation(async (url: string, config) => {
    const params = (config?.params ?? {}) as Params;
    if (url === "/superadmin/plans") return { data: { data: plans } } as never;
    if (url === "/superadmin/subscriptions") {
      const page = Number(params.page ?? 1);
      const perPage = Number(params.per_page ?? 15);
      const filtered = subscriptions.filter(
        (row) =>
          matchSearch(String(params.search ?? ""), [row.tenant.id, row.tenant.name, row.plan.name]) &&
          (!params.filter || row.status === params.filter) &&
          (!params.plan_id || String(row.plan.id) === String(params.plan_id)) &&
          (!params.status || row.status === params.status),
      );
      const total = params.search ? filtered.length : 12;
      return { data: pagePayload(filtered, page, perPage, total) } as never;
    }
    if (url === "/superadmin/invoices") {
      const page = Number(params.page ?? 1);
      const perPage = Number(params.per_page ?? 15);
      const filtered = invoices.filter(
        (row) =>
          matchSearch(String(params.search ?? ""), [row.tenant.id, row.tenant.name, row.invoice_number]) &&
          (!params.status || row.status === params.status) &&
          (!params.tenant_id || row.tenant.id === params.tenant_id) &&
          (!params.invoice_id || String(row.id) === String(params.invoice_id)),
      );
      const total = params.search ? filtered.length : 12;
      return { data: pagePayload(filtered, page, perPage, total) } as never;
    }
    throw new Error(`Unexpected GET ${url}`);
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function renderSubscriptions() {
  return render(
    <SuperAdminAccessProvider initialAccess={createSuperAdminAccess()}>
      <SuperadminSubscriptionsPage />
    </SuperAdminAccessProvider>,
    { wrapper: QueryWrapper },
  );
}

function renderInvoices() {
  return render(
    <SuperAdminAccessProvider initialAccess={createSuperAdminAccess()}>
      <PlatformInvoicesPage />
    </SuperAdminAccessProvider>,
    { wrapper: QueryWrapper },
  );
}
const subsTable = () => screen.getByRole("region", { name: "Danh sách đăng ký gói" });
const invoiceTable = () => screen.getByRole("region", { name: "Danh sách hóa đơn nền tảng" });

describe("superadmin finance list search", () => {
  it("debounces subscription search, preserves filters and resets page with 10 rows per page", async () => {
    state.search = "filter=active&plan_id=2&status=active";
    renderSubscriptions();
    await waitFor(() => expect(within(subsTable()).getByText("Premium")).toBeTruthy());
    expect(within(subsTable()).queryByText("Basic")).toBeNull();

    expect(latestParams("/superadmin/subscriptions")).toMatchObject({
      page: 1,
      per_page: 10,
      filter: "active",
      plan_id: "2",
      status: "active",
    });
    expect(latestParams("/superadmin/subscriptions")).not.toHaveProperty("search");

    fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    await waitFor(() => expect(latestParams("/superadmin/subscriptions")).toMatchObject({ page: 2 }));

    const input = screen.getByLabelText("Tìm kiếm");
    fireEvent.change(input, { target: { value: "Prem" } });
    fireEvent.change(input, { target: { value: "Premium" } });
    expect(listCalls("/superadmin/subscriptions").some((params) => params.search === "Prem")).toBe(false);

    await waitFor(() =>
      expect(latestParams("/superadmin/subscriptions")).toMatchObject({
        page: 1,
        per_page: 10,
        search: "Premium",
        filter: "active",
        plan_id: "2",
        status: "active",
      }),
    );
    expect(listCalls("/superadmin/subscriptions").some((params) => params.search === "Prem")).toBe(false);
  });
  it("searches subscriptions by store name/id or plan name", async () => {
    renderSubscriptions();
    await waitFor(() => expect(within(subsTable()).getByText("Basic")).toBeTruthy());

    const input = screen.getByLabelText("Tìm kiếm");
    fireEvent.change(input, { target: { value: "Premium" } });
    await waitFor(() => {
      const table = subsTable();
      expect(within(table).queryByText("Basic")).toBeNull();
      expect(within(table).getByText("Premium")).toBeTruthy();
    });
    expect(latestParams("/superadmin/subscriptions")).toMatchObject({ page: 1, per_page: 10, search: "Premium" });

    fireEvent.change(input, { target: { value: "shop-a" } });
    await waitFor(() => {
      const table = subsTable();
      expect(within(table).queryByText(longName)).toBeNull();
      expect(within(table).getByText("Basic")).toBeTruthy();
    });

    fireEvent.change(input, { target: { value: "Hoa Sen" } });
    await waitFor(() => {
      const table = subsTable();
      expect(within(table).queryByText("Basic")).toBeNull();
      expect(within(table).getByText(longName)).toBeTruthy();
    });
  });
  it("stacks subscription tenant links with spacing and wrapping while preserving targets", async () => {
    renderSubscriptions();
    await waitFor(() => expect(within(subsTable()).getByText(longName)).toBeTruthy());
    const storeLink = within(subsTable()).getByRole("link", { name: longName });
    expect(storeLink.getAttribute("href")).toBe("/superadmin/tenants/shop-b");
    const row = storeLink.closest("tr");
    expect(row).toBeTruthy();
    const invoiceLink = within(row!).getByRole("link", { name: "Hóa đơn cửa hàng" });
    expect(invoiceLink.getAttribute("href")).toBe("/superadmin/invoices?tenant_id=shop-b");
    const stack = storeLink.parentElement;
    expect(stack?.contains(invoiceLink)).toBe(true);
    expect(stack?.className).toContain("flex-col");
    expect(stack?.className).toContain("gap-1");
    expect(storeLink.className).toContain("max-w-full");
    const name = within(storeLink).getByText(longName);
    expect(name.className).toContain("break-words");
    expect(name.className).toContain("[overflow-wrap:anywhere]");
  });

  it("keeps the stacked tenant links wrapping in compact cards", async () => {
    vi.stubGlobal("matchMedia", vi.fn(() => ({
      get matches() { return true; },
      media: "(max-width: 1023px)",
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })));
    renderSubscriptions();
    const cards = await screen.findByTestId("mobile-resource-list");
    await waitFor(() => expect(within(cards).getByText(longName)).toBeTruthy());
    const card = within(cards).getAllByRole("listitem").find((item) => within(item).queryByText(longName));
    expect(card).toBeTruthy();
    const storeLink = within(card!).getByRole("link", { name: longName });
    expect(storeLink.getAttribute("href")).toBe("/superadmin/tenants/shop-b");
    const invoiceLink = within(card!).getByRole("link", { name: "Hóa đơn cửa hàng" });
    expect(invoiceLink.getAttribute("href")).toBe("/superadmin/invoices?tenant_id=shop-b");
    const stack = storeLink.parentElement;
    expect(stack?.contains(invoiceLink)).toBe(true);
    expect(stack?.className).toContain("flex-col");
    expect(stack?.className).toContain("gap-1");
  });
  it("debounces invoice search, preserves exact filters and navigation, and resets page with 10 rows per page", async () => {
    state.search = "tenant_id=shop-a&invoice_id=10";
    renderInvoices();
    await waitFor(() => expect(within(invoiceTable()).getByText("INV-001")).toBeTruthy());

    expect(latestParams("/superadmin/invoices")).toMatchObject({
      page: 1,
      per_page: 10,
      tenant_id: "shop-a",
      invoice_id: "10",
    });
    expect(latestParams("/superadmin/invoices")).not.toHaveProperty("search");
    expect(screen.getByRole("link", { name: "Bỏ lọc cửa hàng" }).getAttribute("href")).toBe("/superadmin/invoices?invoice_id=10");
    expect(screen.getByRole("link", { name: "Bỏ lọc hóa đơn" }).getAttribute("href")).toBe("/superadmin/invoices?tenant_id=shop-a");

    fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    await waitFor(() => expect(latestParams("/superadmin/invoices")).toMatchObject({ page: 2 }));

    const input = screen.getByLabelText("Tìm kiếm");
    fireEvent.change(input, { target: { value: "INV" } });
    fireEvent.change(input, { target: { value: "INV-001" } });
    await waitFor(() =>
      expect(latestParams("/superadmin/invoices")).toMatchObject({
        page: 1,
        per_page: 10,
        search: "INV-001",
        tenant_id: "shop-a",
        invoice_id: "10",
      }),
    );
    expect(listCalls("/superadmin/invoices").some((params) => params.search === "INV")).toBe(false);
    expect(screen.getByRole("link", { name: "Bỏ lọc cửa hàng" }).getAttribute("href")).toBe("/superadmin/invoices?invoice_id=10");
    expect(screen.getByRole("link", { name: "Bỏ lọc hóa đơn" }).getAttribute("href")).toBe("/superadmin/invoices?tenant_id=shop-a");
  });
  it("searches invoices by store name/id or invoice number", async () => {
    renderInvoices();
    await waitFor(() => expect(within(invoiceTable()).getByText("INV-002")).toBeTruthy());

    const input = screen.getByLabelText("Tìm kiếm");
    fireEvent.change(input, { target: { value: "INV-002" } });
    await waitFor(() => {
      const table = invoiceTable();
      expect(within(table).queryByText("INV-001")).toBeNull();
      expect(within(table).getByText("INV-002")).toBeTruthy();
    });
    expect(latestParams("/superadmin/invoices")).toMatchObject({ page: 1, per_page: 10, search: "INV-002" });

    fireEvent.change(input, { target: { value: "shop-a" } });
    await waitFor(() => {
      const table = invoiceTable();
      expect(within(table).queryByText("INV-002")).toBeNull();
      expect(within(table).getByText("INV-001")).toBeTruthy();
    });

    fireEvent.change(input, { target: { value: "Hoa Sen" } });
    await waitFor(() => {
      const table = invoiceTable();
      expect(within(table).queryByText("INV-001")).toBeNull();
      expect(within(table).getByText("INV-002")).toBeTruthy();
    });
  });
});

function subscriptionStatusSelect() {
  return screen.getByLabelText("Trạng thái đăng ký") as HTMLSelectElement;
}

function chooseSubscriptionStatus(label: string) {
  const select = subscriptionStatusSelect();
  const option = within(select).getByRole("option", { name: label }) as HTMLOptionElement;
  fireEvent.change(select, { target: { value: option.value } });
}

describe("superadmin subscription status filter dropdown", () => {
  it("shows one status dropdown with the exact Vietnamese labels and no filter pills", async () => {
    renderSubscriptions();
    await waitFor(() => expect(within(subsTable()).getByText("Basic")).toBeTruthy());

    const select = subscriptionStatusSelect();
    expect(select.tagName).toBe("SELECT");
    expect(within(select).getAllByRole("option").map((option) => option.textContent)).toEqual([
      "Tất cả",
      "Đang hiệu lực",
      "Dùng thử",
      "Sắp hết hạn trong 7 ngày",
      "Quá hạn thanh toán",
      "Đã hủy",
      "Tạm ngưng",
      "Đã hết hạn",
    ]);
    expect(select.value).toBe("all");
    expect(screen.queryByRole("group", { name: "Lọc theo trạng thái" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Đang hoạt động" })).toBeNull();
    expect(document.querySelector("button[aria-pressed]")).toBeNull();
    expect(latestParams("/superadmin/subscriptions")).toMatchObject({ page: 1, per_page: 10 });
    expect(latestParams("/superadmin/subscriptions")).not.toHaveProperty("filter");
    expect(latestParams("/superadmin/subscriptions")).not.toHaveProperty("status");
  });
  it("sends filter for date-aware choices, keeps plan and search, and resets page", async () => {
    state.search = "plan_id=2";
    renderSubscriptions();
    await waitFor(() => expect(within(subsTable()).getByText("Premium")).toBeTruthy());

    fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    await waitFor(() => expect(latestParams("/superadmin/subscriptions")).toMatchObject({ page: 2 }));

    chooseSubscriptionStatus("Sắp hết hạn trong 7 ngày");
    await waitFor(() => {
      const params = latestParams("/superadmin/subscriptions");
      expect(params).toMatchObject({ page: 1, per_page: 10, filter: "expiring", plan_id: "2" });
      expect(params).not.toHaveProperty("status");
    });

    fireEvent.change(screen.getByLabelText("Tìm kiếm"), { target: { value: "Premium" } });
    await waitFor(() => expect(latestParams("/superadmin/subscriptions")).toMatchObject({ search: "Premium" }));
    chooseSubscriptionStatus("Đang hiệu lực");
    await waitFor(() => {
      const params = latestParams("/superadmin/subscriptions");
      expect(params).toMatchObject({ page: 1, filter: "active", plan_id: "2", search: "Premium" });
      expect(params).not.toHaveProperty("status");
    });

    chooseSubscriptionStatus("Đã hết hạn");
    await waitFor(() => {
      const params = latestParams("/superadmin/subscriptions");
      expect(params).toMatchObject({ page: 1, filter: "expired", plan_id: "2", search: "Premium" });
      expect(params).not.toHaveProperty("status");
    });
  });
  it("sends status for non-date choices, neither for all, keeps plan and search, and resets page", async () => {
    state.search = "plan_id=2";
    renderSubscriptions();
    await waitFor(() => expect(within(subsTable()).getByText("Premium")).toBeTruthy());

    fireEvent.click(screen.getByRole("button", { name: "Trang sau" }));
    await waitFor(() => expect(latestParams("/superadmin/subscriptions")).toMatchObject({ page: 2 }));

    chooseSubscriptionStatus("Dùng thử");
    await waitFor(() => {
      const params = latestParams("/superadmin/subscriptions");
      expect(params).toMatchObject({ page: 1, per_page: 10, status: "trialing", plan_id: "2" });
      expect(params).not.toHaveProperty("filter");
    });

    fireEvent.change(screen.getByLabelText("Tìm kiếm"), { target: { value: "Premium" } });
    await waitFor(() => expect(latestParams("/superadmin/subscriptions")).toMatchObject({ search: "Premium" }));
    for (const [label, status] of [
      ["Quá hạn thanh toán", "past_due"],
      ["Đã hủy", "cancelled"],
      ["Tạm ngưng", "suspended"],
    ] as const) {
      chooseSubscriptionStatus(label);
      await waitFor(() => {
        const params = latestParams("/superadmin/subscriptions");
        expect(params).toMatchObject({ page: 1, status, plan_id: "2", search: "Premium" });
        expect(params).not.toHaveProperty("filter");
      });
    }

    chooseSubscriptionStatus("Tất cả");
    await waitFor(() => {
      const params = latestParams("/superadmin/subscriptions");
      expect(params).toMatchObject({ page: 1, per_page: 10, plan_id: "2", search: "Premium" });
      expect(params).not.toHaveProperty("filter");
      expect(params).not.toHaveProperty("status");
    });
  });
  it("preserves combined deep-link filter and status until the dropdown changes", async () => {
    state.search = "filter=expiring&status=trialing&plan_id=2";
    renderSubscriptions();
    await waitFor(() => expect(listCalls("/superadmin/subscriptions").length).toBeGreaterThan(0));

    const initial = latestParams("/superadmin/subscriptions");
    expect(initial).toMatchObject({ page: 1, per_page: 10, filter: "expiring", status: "trialing", plan_id: "2" });
    expect(subscriptionStatusSelect().value).toBe("filter:expiring");

    chooseSubscriptionStatus("Quá hạn thanh toán");
    await waitFor(() => {
      const params = latestParams("/superadmin/subscriptions");
      expect(params).toMatchObject({ page: 1, status: "past_due", plan_id: "2" });
      expect(params).not.toHaveProperty("filter");
    });

    chooseSubscriptionStatus("Đang hiệu lực");
    await waitFor(() => {
      const params = latestParams("/superadmin/subscriptions");
      expect(params).toMatchObject({ page: 1, filter: "active", plan_id: "2" });
      expect(params).not.toHaveProperty("status");
    });
  });
  it("shows status-only deep links including expired and clears them on dropdown change", async () => {
    state.search = "status=expired";
    renderSubscriptions();
    await waitFor(() => expect(listCalls("/superadmin/subscriptions").length).toBeGreaterThan(0));

    expect(latestParams("/superadmin/subscriptions")).toMatchObject({ page: 1, status: "expired" });
    expect(latestParams("/superadmin/subscriptions")).not.toHaveProperty("filter");
    const select = subscriptionStatusSelect();
    const expiredOption = within(select).getByRole("option", { name: "Đã hết hạn" }) as HTMLOptionElement;
    expect(expiredOption.selected).toBe(true);
    expect(expiredOption.value).toBe("filter:expired");

    chooseSubscriptionStatus("Sắp hết hạn trong 7 ngày");
    await waitFor(() => {
      const params = latestParams("/superadmin/subscriptions");
      expect(params).toMatchObject({ page: 1, filter: "expiring" });
      expect(params).not.toHaveProperty("status");
    });
  });
});
