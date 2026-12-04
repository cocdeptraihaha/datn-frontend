import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import api from "@/lib/api";
import { QueryWrapper } from "@/test-utils";
import CreateStorePage from "./page";

const { push, replace } = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace }),
}));
vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(), post: vi.fn() },
}));
vi.mock("@/lib/useAccessToken", () => ({
  useAccessToken: () => "token-123",
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

const get = api.get as unknown as ReturnType<typeof vi.fn>;
const post = api.post as unknown as ReturnType<typeof vi.fn>;

const renderPage = () =>
  render(
    <QueryWrapper>
      <CreateStorePage />
    </QueryWrapper>,
  );

afterEach(cleanup);

describe("create-store page", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("redirects to /subscription when the account cannot create a store", async () => {
    get.mockResolvedValue({ data: { data: { can_create_store: false } } });

    renderPage();

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/subscription"));
  });

  it("auto-generates a sanitized subdomain from the store name", async () => {
    get.mockResolvedValue({ data: { data: { can_create_store: true } } });

    renderPage();
    await screen.findByLabelText("Tên cửa hàng");

    fireEvent.change(screen.getByLabelText("Tên cửa hàng"), {
      target: { value: "Giày Nam Cao Cấp!" },
    });

    const domain = screen.getByLabelText(/Tên miền phụ|Địa chỉ trang web/) as HTMLInputElement;
    await waitFor(() => expect(domain.value).toBe("giay-nam-cao-cap"));
  });

  it("posts store_id/domain/store_name and routes to /admin", async () => {
    get.mockResolvedValue({ data: { data: { can_create_store: true } } });
    post.mockResolvedValue({ data: { data: { id: "shop" } } });

    renderPage();
    await screen.findByLabelText("Tên cửa hàng");

    fireEvent.change(screen.getByLabelText("Tên cửa hàng"), {
      target: { value: "My Shop" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Tạo cửa hàng ngay/ }));

    await waitFor(() => expect(post).toHaveBeenCalled());
    expect(post).toHaveBeenCalledWith("/auth/stores", {
      store_id: "my-shop",
      domain: "my-shop",
      store_name: "My Shop",
    });
    await waitFor(() => expect(push).toHaveBeenCalledWith("/admin"));
  });

  it("shows a duplicate-subdomain message on a domain 422", async () => {
    get.mockResolvedValue({ data: { data: { can_create_store: true } } });
    post.mockRejectedValue({
      response: {
        status: 422,
        data: {
          message: "The given data was invalid.",
          errors: { domain: ["The domain has already been taken."] },
        },
      },
    });

    renderPage();
    await screen.findByLabelText("Tên cửa hàng");

    fireEvent.change(screen.getByLabelText("Tên cửa hàng"), {
      target: { value: "My Shop" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Tạo cửa hàng ngay/ }));

    expect(await screen.findByText("The domain has already been taken.")).toBeTruthy();
  });

  it("redirects to /subscription when the server returns 402", async () => {
    get.mockResolvedValue({ data: { data: { can_create_store: true } } });
    post.mockRejectedValue({
      response: { status: 402, data: { message: "Cần gói cước", code: "subscription_required" } },
    });

    renderPage();
    await screen.findByLabelText("Tên cửa hàng");

    fireEvent.change(screen.getByLabelText("Tên cửa hàng"), {
      target: { value: "My Shop" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Tạo cửa hàng ngay/ }));

    await waitFor(() => expect(replace).toHaveBeenCalledWith("/subscription"));
  });
});
