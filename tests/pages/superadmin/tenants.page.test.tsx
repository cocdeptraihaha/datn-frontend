import { Suspense } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import api from "@/lib/api";
import { QueryWrapper, createSuperAdminAccess } from "../../support/test-utils";
import { SuperAdminAccessProvider } from "@/components/superadmin/SuperAdminAccess";
import SuperAdminTenantsPage from "@/app/(app)/superadmin/tenants/page";
import TenantDetailView from "@/features/superadmin/tenants/detail/TenantDetailView";

vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));

const plans = [
  { id: 1, name: "Starter", price: 0 },
  { id: 2, name: "Pro", price: 299000 },
];

const tenants = [
  {
    id: "shop-a",
    status: "active",
    created_at: "2026-11-01T00:00:00Z",
    domains: [{ id: 1, domain: "shop-a.localhost" }],
    users: [{ id: 1, name: "Owner A", email: "a@example.com" }],
    active_subscription: { id: 10, plan_id: 1, status: "active", plan: { id: 1, name: "Starter", price: 0 } },
  },
];

afterEach(cleanup);

const renderPage = (access = createSuperAdminAccess()) =>
  render(
    <SuperAdminAccessProvider initialAccess={access}>
      <SuperAdminTenantsPage />
    </SuperAdminAccessProvider>,
    { wrapper: QueryWrapper },
  );

const currentSubscription = tenants[0].active_subscription;
const renderDetail = async (
  subscriptions: Array<Record<string, unknown>>,
  access = createSuperAdminAccess(),
) => {
  vi.mocked(api.get).mockImplementation(async (url: string) => {
    if (url.includes("/plans")) return { data: { data: plans } };
    return { data: { data: { ...tenants[0], subscriptions }, meta: { subscriptions_history: subscriptions } } };
  });
  const params = Promise.resolve({ tenantId: "shop-a" });
  await act(async () => {
    render(
      <SuperAdminAccessProvider initialAccess={access}>
        <Suspense fallback={<div>Loading</div>}>
          <TenantDetailView params={params} />
        </Suspense>
      </SuperAdminAccessProvider>,
      { wrapper: QueryWrapper },
    );
    await params;
  });
};

const openAssign = async (action: "Gán gói" | "Đổi gói") => {
  fireEvent.click(await screen.findByRole("button", { name: action }));
  return screen.findByRole("dialog");
};

describe("tenant subscription assignment", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.includes("/plans")) return { data: { data: plans } };
      return { data: { data: tenants } };
    });
  });

  it("keeps the list detail link but no duplicate assignment action", async () => {
    await act(async () => { renderPage(); });
    const details = await screen.findByRole("link", { name: "Chi tiết" });
    expect(details.getAttribute("href")).toBe("/superadmin/tenants/shop-a");
    expect(screen.queryByRole("button", { name: /Gán gói|Đổi gói/i })).toBeNull();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("offers Đổi gói only in detail, excludes the effective plan and posts active assignment", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { data: {} } });
    await renderDetail([currentSubscription]);
    const dialog = await openAssign("Đổi gói");
    expect(within(dialog).getByText("Starter")).toBeTruthy();
    const choices = within(dialog).getByLabelText("Chọn gói dịch vụ");
    expect(within(choices).queryByRole("option", { name: /Starter/ })).toBeNull();
    fireEvent.change(choices, { target: { value: "2" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận đổi gói" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/superadmin/tenants/shop-a/subscription", {
      plan_id: 2, status: "active", idempotency_key: expect.any(String),
    });
  });

  it("offers Gán gói when the latest subscription was canceled, rather than resurrecting an older active one", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { data: {} } });
    await renderDetail([currentSubscription, { ...currentSubscription, id: 11, status: "cancelled" }]);
    const dialog = await openAssign("Gán gói");
    expect(screen.queryByRole("button", { name: "Đổi gói" })).toBeNull();
    fireEvent.change(within(dialog).getByLabelText("Chọn gói dịch vụ"), { target: { value: "1" } });
    fireEvent.change(within(dialog).getByLabelText("Trạng thái đăng ký"), { target: { value: "trialing" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận gán gói" }));
    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/superadmin/tenants/shop-a/subscription", {
      plan_id: 1, status: "trialing", idempotency_key: expect.any(String),
    });
  });

  it("maps a plan_id 422 onto the select and keeps the modal open", async () => {
    vi.mocked(api.post).mockRejectedValue({
      response: { status: 422, data: { message: "Invalid", errors: { plan_id: ["Gói không tồn tại."] } } },
    });
    await renderDetail([]);
    const dialog = await openAssign("Gán gói");
    fireEvent.change(within(dialog).getByLabelText("Chọn gói dịch vụ"), { target: { value: "1" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận gán gói" }));
    expect(await screen.findByText("Gói không tồn tại.")).toBeTruthy();
    expect(screen.getByRole("dialog")).toBe(dialog);
  });

  it("does not show plan mutation to an operator who only manages tenants", async () => {
    await renderDetail([currentSubscription], createSuperAdminAccess({
      permissions: ["tenants.view", "tenants.manage", "subscriptions.view"],
    }));
    expect(await screen.findByText("Gói dịch vụ hiện tại")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Gán gói|Đổi gói/i })).toBeNull();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("allows the subscriptions manager without tenant management to open the action", async () => {
    await renderDetail([], createSuperAdminAccess({
      permissions: ["tenants.view", "subscriptions.view", "subscriptions.manage"],
    }));
    expect(await openAssign("Gán gói")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("hides write actions for a read-only operator but keeps detail links", async () => {
    renderPage(createSuperAdminAccess({ permissions: ["tenants.view"] }));

    expect(await screen.findByRole("link", { name: "Chi tiết" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Gán Gói" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Khóa Store" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Tạo cửa hàng" })).toBeNull();
  });

  it("requires a reason before locking and sends it with the status", async () => {
    vi.mocked(api.put).mockResolvedValue({ data: { data: {} } });

    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Khóa Store/ }));
    const dialog = await screen.findByRole("dialog");

    fireEvent.click(within(dialog).getByRole("button", { name: "Tạm khóa" }));
    expect(await within(dialog).findByText("Vui lòng nhập lý do tạm khóa cửa hàng.")).toBeTruthy();
    expect(api.put).not.toHaveBeenCalled();

    fireEvent.change(within(dialog).getByLabelText(/Lý do/), {
      target: { value: "Quá hạn thanh toán" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Tạm khóa" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put).toHaveBeenCalledWith("/superadmin/tenants/shop-a/status", {
      status: "suspended",
      reason: "Quá hạn thanh toán",
    });
  });

  it("refreshes plans on opening create-store and filters disabled plans", async () => {
    let offeredPlans = [...plans];
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.includes("/plans")) return { data: { data: offeredPlans } };
      return { data: { data: tenants } };
    });
    renderPage();
    await screen.findByRole("link", { name: "Chi tiết" });
    await waitFor(() => expect(vi.mocked(api.get).mock.calls.some(([url]) => url === "/superadmin/plans")).toBe(true));
    offeredPlans = [...plans, { id: 3, name: "New Active", price: 123000 }, { id: 4, name: "Not Available", price: 456000, is_active: false } as typeof plans[number]];
    fireEvent.click(screen.getByRole("button", { name: "Tạo cửa hàng" }));
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByRole("option", { name: "New Active" })).toBeTruthy();
    expect(within(dialog).queryByRole("option", { name: "Not Available" })).toBeNull();
  });

  it("creates a manual tenant with the expected contract payload", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { data: {} } });

    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Tạo cửa hàng" }));
    const dialog = await screen.findByRole("dialog");

    fireEvent.change(within(dialog).getByLabelText(/Tên cửa hàng/), { target: { value: "Shop C" } });
    fireEvent.change(within(dialog).getByLabelText(/Email chủ sở hữu/), { target: { value: "owner@example.com" } });
    fireEvent.change(within(dialog).getByLabelText(/Slug cửa hàng/), { target: { value: "shop-c" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Tạo cửa hàng" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/superadmin/tenants", {
      store_name: "Shop C",
      slug: "shop-c",
      owner_email: "owner@example.com",
      plan_id: undefined,
      idempotency_key: expect.any(String),
    });
  });
});

const deferred = <T,>() => {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
};

const OLD_TS = "2026-11-01T00:00:00Z";
const NEW_TS = "2026-12-26T00:00:00Z";
const NEWER_TS = "2026-12-27T00:00:00Z";

const tenantRow = (status: string, updatedAt = OLD_TS) => ({
  id: "shop-a",
  status,
  created_at: "2026-11-01T00:00:00Z",
  updated_at: updatedAt,
  domains: [{ id: 1, domain: "shop-a.localhost" }],
  users: [{ id: 1, name: "Owner A", email: "a@example.com" }],
  active_subscription: {
    id: 10,
    plan_id: 1,
    status: "active",
    starts_at: "2026-11-01T00:00:00Z",
    ends_at: null,
    plan: { id: 1, name: "Starter", price: 0 },
  },
});

const tenantsTable = () => screen.getByRole("region", { name: "Danh sách cửa hàng" });

describe("tenant status lock and unlock", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("shows the locked badge and unlock button from the PUT response before background sync", async () => {
    let tenantGets = 0;
    const background = deferred<{ data: unknown }>();
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url.includes("/plans")) return Promise.resolve({ data: { data: plans } });
      tenantGets += 1;
      if (tenantGets === 1) return Promise.resolve({ data: { data: [tenantRow("active")] } });
      return background.promise;
    });
    vi.mocked(api.put).mockResolvedValue({
      data: {
        data: {
          id: "shop-a",
          status: "suspended",
          updated_at: NEW_TS,
          domains: [{ id: 1, domain: "shop-a.localhost" }],
        },
      },
    });

    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Khóa Store/ }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Lý do/), { target: { value: "Vi phạm điều khoản" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Tạm khóa" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put).toHaveBeenCalledWith("/superadmin/tenants/shop-a/status", {
      status: "suspended",
      reason: "Vi phạm điều khoản",
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    const table = tenantsTable();
    await waitFor(() => expect(within(table).getByText("Tạm khóa")).toBeTruthy());
    expect(within(table).getByRole("button", { name: "Mở Khóa" })).toBeTruthy();
    expect(within(table).queryByRole("button", { name: /Khóa Store/ })).toBeNull();
    await waitFor(() => expect(tenantGets).toBeGreaterThanOrEqual(2));

    background.resolve({ data: { data: [tenantRow("suspended", NEW_TS)] } });
  });

  it("unlocks a suspended tenant without requiring a reason and flips the row back", async () => {
    let status = "suspended";
    let updatedAt = OLD_TS;
    const base = tenantRow("suspended");
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.includes("/plans")) return { data: { data: plans } };
      return { data: { data: [{ ...base, status, updated_at: updatedAt }] } };
    });
    vi.mocked(api.put).mockImplementation(async () => {
      status = "active";
      updatedAt = NEW_TS;
      return { data: { data: { ...base, status, updated_at: updatedAt } } };
    });

    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Mở Khóa" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Khôi phục" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put).toHaveBeenCalledWith("/superadmin/tenants/shop-a/status", {
      status: "active",
      reason: undefined,
    });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

    const table = tenantsTable();
    await waitFor(() => expect(within(table).getByText("Hoạt động")).toBeTruthy());
    expect(within(table).getByRole("button", { name: /Khóa Store/ })).toBeTruthy();
    expect(within(table).queryByRole("button", { name: "Mở Khóa" })).toBeNull();
  });

  it("prevents duplicate submits while the status request is pending", async () => {
    let status = "active";
    let updatedAt = OLD_TS;
    const base = tenantRow("active");
    const pending = deferred<{ data: unknown }>();
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.includes("/plans")) return { data: { data: plans } };
      return { data: { data: [{ ...base, status, updated_at: updatedAt }] } };
    });
    vi.mocked(api.put).mockImplementation(() => {
      status = "suspended";
      updatedAt = NEW_TS;
      return pending.promise;
    });

    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Khóa Store/ }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Lý do/), { target: { value: "Vi phạm" } });
    const form = dialog.querySelector("form") as HTMLFormElement;

    act(() => {
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put).toHaveBeenCalledTimes(1);

    pending.resolve({ data: { data: { ...base, status: "suspended", updated_at: NEW_TS } } });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(within(tenantsTable()).getByText("Tạm khóa")).toBeTruthy();
  });

  it("keeps the previous status and reports the error when the update fails", async () => {
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.includes("/plans")) return { data: { data: plans } };
      return { data: { data: [tenantRow("active")] } };
    });
    vi.mocked(api.put).mockRejectedValue({
      response: { status: 500, data: { message: "Không thể cập nhật trạng thái" } },
    });

    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Khóa Store/ }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Lý do/), { target: { value: "Vi phạm" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Tạm khóa" }));

    expect(await within(dialog).findByText("Không thể cập nhật trạng thái")).toBeTruthy();
    expect(toast.error).toHaveBeenCalledWith("Không thể cập nhật trạng thái");
    expect(screen.getByRole("dialog")).toBe(dialog);

    const table = tenantsTable();
    expect(within(table).getByText("Hoạt động")).toBeTruthy();
    expect(within(table).getByRole("button", { name: /Khóa Store/ })).toBeTruthy();
    expect(within(table).queryByRole("button", { name: "Mở Khóa" })).toBeNull();
  });

  it("does not let an older in-flight list response overwrite the updated status", async () => {
    const base = tenantRow("active");
    let tenantGets = 0;
    const staleRefresh = deferred<{ data: unknown }>();
    const freshRefresh = deferred<{ data: unknown }>();
    vi.mocked(api.get).mockImplementation((url: string) => {
      if (url.includes("/plans")) return Promise.resolve({ data: { data: plans } });
      tenantGets += 1;
      if (tenantGets === 1) return Promise.resolve({ data: { data: [base] } });
      if (tenantGets === 2) return staleRefresh.promise;
      return freshRefresh.promise;
    });
    vi.mocked(api.put).mockResolvedValue({
      data: { data: { ...base, status: "suspended", updated_at: NEW_TS } },
    });

    renderPage();
    await screen.findByRole("button", { name: /Khóa Store/ });
    fireEvent.click(screen.getByRole("button", { name: "Làm mới" }));
    await waitFor(() => expect(tenantGets).toBe(2));

    fireEvent.click(screen.getByRole("button", { name: /Khóa Store/ }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Lý do/), { target: { value: "Vi phạm" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Tạm khóa" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    const table = tenantsTable();
    await waitFor(() => expect(within(table).getByText("Tạm khóa")).toBeTruthy());
    await waitFor(() => expect(tenantGets).toBeGreaterThanOrEqual(3));

    freshRefresh.resolve({ data: { data: [{ ...base, status: "suspended", updated_at: NEW_TS }] } });
    staleRefresh.resolve({ data: { data: [base] } });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    await waitFor(() => expect(within(table).getByText("Tạm khóa")).toBeTruthy());
    expect(within(table).queryByText("Hoạt động")).toBeNull();
  });

  it("retains the locked status when the post-PUT background sync returns a stale row", async () => {
    let tenantGets = 0;
    let serverStatus = "active";
    let serverUpdatedAt = OLD_TS;
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.includes("/plans")) return { data: { data: plans } };
      tenantGets += 1;
      return { data: { data: [tenantRow(serverStatus, serverUpdatedAt)] } };
    });
    vi.mocked(api.put).mockResolvedValue({
      data: { data: tenantRow("suspended", NEW_TS) },
    });

    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: /Khóa Store/ }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Lý do/), { target: { value: "Vi phạm" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Tạm khóa" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(tenantGets).toBeGreaterThanOrEqual(2));

    const table = tenantsTable();
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    await waitFor(() => expect(within(table).getByText("Tạm khóa")).toBeTruthy());
    expect(within(table).getByRole("button", { name: "Mở Khóa" })).toBeTruthy();

    serverStatus = "active";
    serverUpdatedAt = NEWER_TS;
    fireEvent.click(screen.getByRole("button", { name: "Làm mới" }));
    await waitFor(() => expect(within(table).getByText("Hoạt động")).toBeTruthy());
    expect(within(table).getByRole("button", { name: /Khóa Store/ })).toBeTruthy();
  });

  it("retains the unlocked status when the post-PUT background sync returns a stale row", async () => {
    let tenantGets = 0;
    const serverStatus = "suspended";
    const serverUpdatedAt = OLD_TS;
    vi.mocked(api.get).mockImplementation(async (url: string) => {
      if (url.includes("/plans")) return { data: { data: plans } };
      tenantGets += 1;
      return { data: { data: [tenantRow(serverStatus, serverUpdatedAt)] } };
    });
    vi.mocked(api.put).mockResolvedValue({
      data: { data: tenantRow("active", NEW_TS) },
    });

    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Mở Khóa" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Khôi phục" }));

    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(tenantGets).toBeGreaterThanOrEqual(2));

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    const table = tenantsTable();
    await waitFor(() => expect(within(table).getByText("Hoạt động")).toBeTruthy());
    expect(within(table).getByRole("button", { name: /Khóa Store/ })).toBeTruthy();
    expect(within(table).queryByRole("button", { name: "Mở Khóa" })).toBeNull();
  });
});
