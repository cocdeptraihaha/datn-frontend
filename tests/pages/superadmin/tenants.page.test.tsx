import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper, createSuperAdminAccess } from "../../support/test-utils";
import { SuperAdminAccessProvider } from "@/components/superadmin/SuperAdminAccess";
import SuperAdminTenantsPage from "@/app/(app)/superadmin/tenants/page";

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

const openAssign = async () => {
  await screen.findByRole("button", { name: "Gán Gói" });
  fireEvent.click(screen.getByRole("button", { name: "Gán Gói" }));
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

  it("prefills the current plan and posts { plan_id, status: 'active' }", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { data: {} } });

    renderPage();
    const dialog = await openAssign();

    expect((within(dialog).getByLabelText("Chọn Gói Dịch Vụ") as HTMLSelectElement).value).toBe("1");

    fireEvent.change(within(dialog).getByLabelText("Chọn Gói Dịch Vụ"), {
      target: { value: "2" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận gán gói" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/superadmin/tenants/shop-a/subscription", {
      plan_id: 2,
      status: "active",
      idempotency_key: expect.any(String),
    });
  });

  it("maps a plan_id 422 onto the select and keeps the modal open", async () => {
    vi.mocked(api.post).mockRejectedValue({
      response: { status: 422, data: { message: "Invalid", errors: { plan_id: ["Gói không tồn tại."] } } },
    });

    renderPage();
    const dialog = await openAssign();

    fireEvent.click(within(dialog).getByRole("button", { name: "Xác nhận gán gói" }));

    expect(await screen.findByText("Gói không tồn tại.")).toBeTruthy();
    expect(screen.getByRole("dialog")).toBe(dialog);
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
