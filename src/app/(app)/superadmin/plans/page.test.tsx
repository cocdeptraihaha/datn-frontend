import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "@/test-utils";
import SuperAdminPlansPage from "./page";

vi.mock("@/lib/api", () => ({
  TENANT_ID_KEY: "tenant_id",
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));
vi.mock("sonner", () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

const initialPlans = [
  {
    id: 1,
    name: "Starter",
    slug: "starter",
    price: 0,
    interval: "month",
    limits: { max_products: 50, max_storage_mb: 500 },
    features: ["custom_domain"],
    is_active: true,
    subscriptions_count: 2,
  },
];

afterEach(cleanup);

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
    render(<SuperAdminPlansPage />, { wrapper: QueryWrapper });
    await screen.findByText("Starter");

    const dialog = await openCreate();
    fireEvent.click(screen.getByRole("button", { name: "Tạo gói cước" }));

    expect(await screen.findByText("Vui lòng nhập tên gói cước.")).toBeTruthy();
    expect(dialog).toBeTruthy();
    expect(api.post).not.toHaveBeenCalled();
  });

  it("posts the payload contract with numeric price/limits and parsed features", async () => {
    vi.mocked(api.post).mockResolvedValue({ data: { data: { ...initialPlans[0], id: 9 } } });

    render(<SuperAdminPlansPage />, { wrapper: QueryWrapper });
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
    fireEvent.change(within(dialog).getByLabelText("Max Sản phẩm"), {
      target: { value: "500" },
    });
    fireEvent.change(within(dialog).getByLabelText("Max Dung lượng (MB)"), {
      target: { value: "2048" },
    });
    fireEvent.change(within(dialog).getByLabelText(/Tính năng/), {
      target: { value: "custom_domain, priority_support" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Tạo gói cước" }));

    await waitFor(() => expect(api.post).toHaveBeenCalledTimes(1));
    expect(api.post).toHaveBeenCalledWith("/superadmin/plans", {
      name: "Pro Merchant",
      slug: undefined,
      price: 299000,
      interval: "year",
      limits: { max_products: 500, max_storage_mb: 2048 },
      features: ["custom_domain", "priority_support"],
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

    render(<SuperAdminPlansPage />, { wrapper: QueryWrapper });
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
});
