import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "@/test-utils";
import SuperAdminTenantsPage from "./page";

vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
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

const renderPage = () => render(<SuperAdminTenantsPage />, { wrapper: QueryWrapper });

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
});
