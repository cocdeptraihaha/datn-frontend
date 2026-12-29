import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import MerchantAiAssistant from "@/features/ai/admin/MerchantAiAssistant";
import { QueryWrapper } from "../../support/test-utils";
import { DEFAULT_AI_SETTINGS } from "@/lib/aiAssistant";
import api from "@/lib/api";
import { parseAiReportContext } from "@/features/ai/contract";

const access = vi.hoisted(() => ({ tenantId: "tenant-a", role: "owner", permissions: ["*"], loading: false, can: (() => true) as (permission: string) => boolean }));
vi.mock("@/components/admin/AdminAccessProvider", () => ({ useAdminAccess: () => access }));
vi.mock("@/lib/useAccessToken", () => ({ useAccessToken: () => "test-session" }));
vi.mock("next/navigation", () => ({ usePathname: () => "/admin" }));
vi.mock("@/lib/api", async () => (await import("../../support/test-mocks")).createApiMockModule(["get", "post"], { tenantIdKey: true }));

const overview = (label: string) => ({ data: { generated_at: "2026-12-26T04:00:00Z", period_label: "Hôm nay", items: [
  { key: "open_orders", label, value: "5", detail: "Current", href: "https://evil.invalid" },
  { key: "receipts", label: "Hidden finance", value: "9", detail: "Denied" },
] } });
let mode = "normal";

beforeEach(() => {
  vi.resetAllMocks();
  mode = "normal";
  access.tenantId = "tenant-a";
  access.role = "owner";
  access.permissions = ["*"];
  access.can = () => true;
  vi.mocked(api.get).mockImplementation(async (url) => {
    if (url === "/admin/ai/settings") return { data: { data: { owner: true, configured: false, settings: { ...DEFAULT_AI_SETTINGS, merchant: true, orders: true }, capabilities: ["orders"] } } };
    if (mode === "error") throw new Error("Unreachable");
    if (mode === "empty") return { data: { data: { generated_at: "2026-12-26T04:00:00Z", period_label: "Hôm nay", items: [] } } };
    return { data: overview(access.tenantId) };
  });
});
afterEach(cleanup);
const overviewCalls = () => vi.mocked(api.get).mock.calls.filter(([url]) => url === "/admin/ai/overview");

it("only fetches on first open; filters unauthorized rows and uses static links; refreshes explicitly without POST", async () => {
  render(<MerchantAiAssistant />, { wrapper: QueryWrapper });
  const launcher = await screen.findByRole("button", { name: "Mở trợ lý AI" });
  expect(overviewCalls()).toHaveLength(0);
  fireEvent.click(launcher);
  await screen.findByText("tenant-a");
  expect(overviewCalls()).toHaveLength(1);
  expect(screen.queryByText("Hidden finance")).toBeNull();
  expect(screen.getByRole("link", { name: "Xem đơn chờ" }).getAttribute("href")).toBe("/admin/orders?status=open");
  expect(screen.getByRole("button", { name: "COD chờ nhận" })).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Đóng trợ lý AI" }));
  fireEvent.click(launcher);
  await screen.findByText("tenant-a");
  expect(overviewCalls()).toHaveLength(1);
  fireEvent.click(screen.getByRole("button", { name: "Làm mới" }));
  await waitFor(() => expect(overviewCalls()).toHaveLength(2));
  expect(api.post).not.toHaveBeenCalled();
});

it("does not carry the overview across tenants", async () => {
  const view = render(<MerchantAiAssistant />, { wrapper: QueryWrapper });
  fireEvent.click(await screen.findByRole("button", { name: "Mở trợ lý AI" }));
  await screen.findByText("tenant-a");
  access.tenantId = "tenant-b";
  view.rerender(<MerchantAiAssistant />);
  fireEvent.click(await screen.findByRole("button", { name: "Mở trợ lý AI" }));
  await screen.findByText("tenant-b");
  expect(screen.queryByText("tenant-a")).toBeNull();
  expect(overviewCalls().at(-1)?.[1]).toMatchObject({ headers: { "X-Tenant-Id": "tenant-b" } });
});

it("shows inaccessible and empty states rather than zero values", async () => {
  mode = "error";
  render(<MerchantAiAssistant />, { wrapper: QueryWrapper });
  fireEvent.click(await screen.findByRole("button", { name: "Mở trợ lý AI" }));
  await screen.findByRole("alert");
  mode = "empty";
  fireEvent.click(screen.getByRole("button", { name: "Làm mới" }));
  await screen.findByText(/Chưa có chỉ số phù hợp/);
  expect(api.post).not.toHaveBeenCalled();
});

it("switching tenant under limited staff permissions removes prior-store finance and data", async () => {
  access.role = "staff";
  access.permissions = ["orders.view", "dashboard.view"];
  access.can = (permission: string) => access.permissions.includes(permission);
  vi.mocked(api.get).mockImplementation(async (url, options) => {
    const tenant = (options?.headers as Record<string, string> | undefined)?.["X-Tenant-Id"];
    if (url === "/admin/ai/settings") {
      const full = tenant === "tenant-a";
      return { data: { data: { owner: false, configured: false, settings: { ...DEFAULT_AI_SETTINGS, merchant: true, orders: true, revenue: full }, capabilities: full ? ["orders", "revenue"] : ["orders"] } } };
    }
    const label = tenant === "tenant-a" ? "Shop A unpaid COD" : "Shop B order";
    return { data: { data: { generated_at: "2026-12-26T04:00:00Z", period_label: "Hôm nay", items: [
      { key: "open_orders", label, value: tenant === "tenant-a" ? "2" : "1", detail: "Hiện tại" },
      { key: "revenue", label: "Shop A order value", value: "300.000 ₫", detail: "Không gồm đơn hủy" },
      { key: "receipts", label: "Shop A receipt", value: "150.000 ₫", detail: "Tiền thực thu" },
    ] } } };
  });
  const view = render(<MerchantAiAssistant />, { wrapper: QueryWrapper });
  fireEvent.click(await screen.findByRole("button", { name: "Mở trợ lý AI" }));
  await screen.findByText("Shop A unpaid COD");
  expect(screen.getByText("Shop A order value")).toBeTruthy();
  expect(screen.getByText("Shop A receipt")).toBeTruthy();

  access.tenantId = "tenant-b";
  access.permissions = ["orders.view"];
  view.rerender(<MerchantAiAssistant />);
  expect(screen.queryByText("Shop A receipt")).toBeNull();
  fireEvent.click(await screen.findByRole("button", { name: "Mở trợ lý AI" }));
  await screen.findByText("Shop B order");
  expect(screen.queryByText("Shop A unpaid COD")).toBeNull();
  expect(screen.queryByText("Shop A order value")).toBeNull();
  expect(screen.queryByText("Shop A receipt")).toBeNull();
  expect(overviewCalls()).toHaveLength(2);
  expect(api.post).not.toHaveBeenCalled();
});


it("renders a deterministic report response as spaced paragraphs and a semantic list", async () => {
  vi.mocked(api.post).mockResolvedValue({
    data: { data: { kind: "answer", topic: "orders", products: [], answer: "Đơn hàng hôm nay:\n- Kỳ này: 5 đơn\n- Kỳ trước: 3 đơn\n\nThay đổi số đơn: 2." } },
  });
  render(<MerchantAiAssistant />, { wrapper: QueryWrapper });
  fireEvent.click(await screen.findByRole("button", { name: "Mở trợ lý AI" }));
  await screen.findByText("tenant-a");
  fireEvent.click(screen.getByRole("button", { name: /^Đơn hàng$/ }));
  await screen.findByText("Đơn hàng hôm nay:");
  const body = screen.getAllByTestId("ai-message-text").at(-1)!;
  expect(within(body).getAllByRole("listitem").map((node) => node.textContent)).toEqual(["Kỳ này: 5 đơn", "Kỳ trước: 3 đơn"]);
  expect(within(body).getByText("Thay đổi số đơn: 2.")).toBeTruthy();
});

it("accepts new rolling report periods while rejecting malformed or over-limit metadata", () => {
  const context = { topic: "orders", as_of: 1798275600 };
  for (const period of ["1d", "14d", "60d", "3660d", "day:2026-12-25", "range:2026-12-14:2026-12-20"]) {
    expect(parseAiReportContext({ ...context, period })).toEqual({ ...context, period });
  }
  for (const period of ["0d", "-1d", "014d", "3661d", "99999d", "14.5d", "day:2026-11-31"]) {
    expect(parseAiReportContext({ ...context, period })).toBeNull();
  }
});

it("validates age context only for the current open-order report", () => {
  const context = { topic: "open_orders", period: "age:24h", as_of: 1798275600 };
  expect(parseAiReportContext(context)).toEqual(context);
  for (const period of ["24d", "age:0h", "age:87841h", "age:-1h", "age:024h"]) {
    expect(parseAiReportContext({ ...context, period })).toBeNull();
  }
  expect(parseAiReportContext({ ...context, topic: "orders" })).toBeNull();
});
