import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper, createSuperAdminAccess } from "../../support/test-utils";
import { SuperAdminAccessProvider } from "@/components/superadmin/SuperAdminAccess";
import SuperAdminPlansPage from "@/app/(app)/superadmin/plans/page";

vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
}));

const initialPlans = [
  {
    id: 1,
    name: "Starter",
    slug: "starter",
    price: 0,
    interval: "month",
    trial_days: 14,
    limits: { max_products: 50, max_storage_mb: 500, max_staff: 3, max_domains: 1 },
    features: ["custom_domain"],
    is_active: true,
    subscriptions_count: 2,
  },
];

afterEach(cleanup);

const renderPage = (access = createSuperAdminAccess()) =>
  render(
    <SuperAdminAccessProvider initialAccess={access}>
      <SuperAdminPlansPage />
    </SuperAdminAccessProvider>,
    { wrapper: QueryWrapper },
  );

const openCreate = async () => {
  fireEvent.click(screen.getByRole("button", { name: /Tạo Gói Mới/ }));
  return screen.findByRole("dialog");
};

describe("superadmin plans form", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(api.get).mockResolvedValue({ data: { data: initialPlans } });
  });

  it("blocks a blank name with an inline error and never posts", async () => {
    renderPage();
    await screen.findByText("Starter");

    const dialog = await openCreate();
    fireEvent.click(within(dialog).getByRole("button", { name: "Tạo gói cước" }));

    expect(await screen.findByText("Vui lòng nhập tên gói cước.")).toBeTruthy();
    expect(dialog).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("posts the payload contract with numeric price/limits, trial_days and parsed features", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { data: { ...initialPlans[0], id: 9 } } });

    renderPage();
    await screen.findByText("Starter");

    const dialog = await openCreate();
    fireEvent.change(within(dialog).getByLabelText("Tên gói cước *"), {
      target: { value: "Pro Merchant" },
    });
    fireEvent.change(within(dialog).getByLabelText("Giá (VNĐ) *"), {
      target: { value: "299000" },
    });
    fireEvent.change(within(dialog).getByLabelText("Chu kỳ thanh toán"), {
      target: { value: "year" },
    });
    fireEvent.change(within(dialog).getByLabelText("Sản phẩm tối đa"), {
      target: { value: "500" },
    });
    fireEvent.change(within(dialog).getByLabelText("Dung lượng media tối đa (MB)"), {
      target: { value: "2048" },
    });
    fireEvent.change(within(dialog).getByLabelText("Thời gian dùng thử (ngày)"), {
      target: { value: "30" },
    });
    fireEvent.change(within(dialog).getByLabelText(/Mô tả quyền lợi/), {
      target: { value: "custom_domain\npriority_support" },
    });
    fireEvent.change(within(dialog).getByLabelText("AI quản trị"), { target: { value: "enabled" } });
    fireEvent.change(within(dialog).getByLabelText("AI thiết kế Puck"), { target: { value: "disabled" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Tạo gói cước" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/superadmin/plans", {
      name: "Pro Merchant",
      slug: undefined,
      price: 299000,
      interval: "year",
      trial_days: 30,
      limits: {
        max_products: 500,
        max_storage_mb: 2048,
        max_staff: null,
      },
      features: { labels: ["custom_domain", "priority_support"], ai_admin: true, ai_puck: false },
      is_active: true,
    });
  });

  it("maps a slug 422 onto the field and keeps the modal values", async () => {
    vi.mocked(api.post).mockRejectedValue({
      response: {
        status: 422,
        data: {
          message: "The slug has already been taken.",
          errors: { slug: ["Slug đã tồn tại."] },
        },
      },
    });

    renderPage();
    await screen.findByText("Starter");

    const dialog = await openCreate();
    fireEvent.change(within(dialog).getByLabelText("Tên gói cước *"), {
      target: { value: "Duplicate" },
    });
    fireEvent.change(within(dialog).getByLabelText("Slug định danh"), {
      target: { value: "starter" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Tạo gói cước" }));

    expect(await screen.findByText("Slug đã tồn tại.")).toBeTruthy();
    expect(screen.getByRole("dialog")).toBe(dialog);
    expect((within(dialog).getByLabelText("Slug định danh") as HTMLInputElement).value).toBe("starter");
  });

  it("hides create/edit/delete controls for read-only access", async () => {
    renderPage(createSuperAdminAccess({ permissions: ["subscriptions.view"] }));
    await screen.findByText("Starter");

    expect(screen.queryByRole("button", { name: /Tạo Gói Mới/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Chỉnh sửa gói/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Xóa gói/ })).toBeNull();
  });

  it("preserves explicit unlimited/zero and old monitoring/unknown metadata when editing a commercial limit", async () => {
    const legacyPlan = {
      ...initialPlans[0],
      limits: { max_products: null, max_storage_mb: 0, max_staff: 3, max_domains: 1, max_database_mb: 987, legacy_unknown: 77 },
      features: ["Hỗ trợ email, theo giờ", "feature:legacy", "premium_components"],
    };
    vi.mocked(api.get).mockResolvedValue({ data: { data: [legacyPlan] } });
    vi.mocked(api.put).mockResolvedValue({ data: { data: legacyPlan } });
    renderPage();
    await screen.findByText("Starter");
    fireEvent.click(screen.getByRole("button", { name: /Chỉnh sửa gói/ }));
    const dialog = await screen.findByRole("dialog");
    expect((within(dialog).getByLabelText("Sản phẩm tối đa") as HTMLInputElement).value).toBe("");
    expect((within(dialog).getByLabelText("Dung lượng media tối đa (MB)") as HTMLInputElement).value).toBe("0");
    expect(within(dialog).queryByLabelText(/Tên miền tối đa/)).toBeNull();
    expect((within(dialog).getByLabelText(/Mô tả quyền lợi/) as HTMLTextAreaElement).value).toBe("Hỗ trợ email, theo giờ");
    fireEvent.change(within(dialog).getByLabelText("Nhân viên tối đa"), { target: { value: "0" } });
    fireEvent.change(within(dialog).getByLabelText("AI cửa hàng"), { target: { value: "disabled" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Cập nhật gói" }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    expect(api.put).toHaveBeenCalledWith("/superadmin/plans/1", expect.objectContaining({
      limits: { max_staff: 0 },
      features: { labels: ["Hỗ trợ email, theo giờ"], ai_storefront: false, "1": "feature:legacy", "2": "premium_components" },
    }));
  });

  it("does not synthesize missing quotas or change unknown feature keys on a metadata-only update", async () => {
    const plan = {
      ...initialPlans[0],
      limits: { max_products: null, legacy_unknown: 8 },
      features: { labels: ["Quyền lợi hiển thị"], ai_admin: false, ai_puck: true, unknown_machine: true },
    };
    vi.mocked(api.get).mockResolvedValue({ data: { data: [plan] } });
    vi.mocked(api.put).mockResolvedValue({ data: { data: plan } });
    renderPage();
    await screen.findByText("Quyền lợi hiển thị");
    fireEvent.click(screen.getByRole("button", { name: /Chỉnh sửa gói/ }));
    const dialog = await screen.findByRole("dialog");
    expect((within(dialog).getByLabelText("AI quản trị") as HTMLSelectElement).value).toBe("disabled");
    expect((within(dialog).getByLabelText("AI cửa hàng") as HTMLSelectElement).value).toBe("default");
    fireEvent.change(within(dialog).getByLabelText("Tên gói cước *"), { target: { value: "Starter mới" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Cập nhật gói" }));
    await waitFor(() => expect(api.put).toHaveBeenCalledTimes(1));
    const body = vi.mocked(api.put).mock.calls[0]?.[1];
    expect(body).not.toHaveProperty("limits");
    expect(body).toMatchObject({ name: "Starter mới", features: plan.features });
  });

  it("rejects decimal quota rather than silently rounding down", async () => {
    renderPage();
    await screen.findByText("Starter");
    const dialog = await openCreate();
    fireEvent.change(within(dialog).getByLabelText("Tên gói cước *"), { target: { value: "Invalid quota" } });
    fireEvent.change(within(dialog).getByLabelText("Sản phẩm tối đa"), { target: { value: "1.5" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Tạo gói cước" }));
    expect(await within(dialog).findByText("Giới hạn phải là số nguyên không âm.")).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

});
