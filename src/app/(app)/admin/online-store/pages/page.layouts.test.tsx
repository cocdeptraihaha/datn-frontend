import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import { createSitePage } from "@/page-builder/services/site-pages";
import OnlineStorePagesPage from "./page";

const { apiGet } = vi.hoisted(() => ({ apiGet: vi.fn() }));

vi.mock("next/link", () => ({
  default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a {...props}>{children}</a>
  ),
}));
vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => ({ can: () => true, loading: false }),
}));
vi.mock("@/lib/queries", () => ({
  sitePagesQueryOptions: { queryKey: ["admin", "site-pages"], queryFn: async () => [] },
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: [], isLoading: false, isError: false }),
}));
vi.mock("@/lib/api", () => ({ default: { get: apiGet } }));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("@/page-builder/services/site-pages", () => ({
  createSitePage: vi.fn(),
}));

const create = createSitePage as unknown as Mock;

describe("OnlineStorePagesPage creation flows", () => {
  beforeEach(() => {
    create.mockReset();
    apiGet.mockReset();
    apiGet.mockResolvedValue({
      data: { data: [{ id: 4, name: "Điện thoại" }] },
    });
  });

  afterEach(() => cleanup());

  it("validates and creates a custom policy page", async () => {
    create.mockResolvedValue({
      slug: "bao-hanh",
      title: "Bảo hành",
      page_type: "policy",
      draft_version: 1,
      published_version: null,
    });

    render(<OnlineStorePagesPage />);
    fireEvent.click(screen.getByRole("button", { name: /Tạo trang mới/ }));
    fireEvent.click(screen.getByRole("button", { name: "Tạo trang" }));
    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(create).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText(/Đường dẫn/), { target: { value: "bao-hanh" } });
    fireEvent.change(screen.getByLabelText(/Tiêu đề/), { target: { value: "Bảo hành" } });
    fireEvent.change(screen.getByLabelText(/Loại trang/), { target: { value: "policy" } });
    fireEvent.click(screen.getByRole("button", { name: "Tạo trang" }));

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith({
        slug: "bao-hanh",
        title: "Bảo hành",
        page_type: "policy",
      }),
    );
    expect(await screen.findByRole("link", { name: /Mở trình chỉnh sửa/ })).toBeTruthy();
  });

  it("creates the missing shop product layout and a category layout", async () => {
    create.mockResolvedValue({
      slug: "product-layout",
      title: "Bố cục sản phẩm cửa hàng",
      page_type: "product",
      draft_version: 1,
      published_version: null,
    });

    render(<OnlineStorePagesPage />);

    fireEvent.click(screen.getAllByRole("button", { name: "Tạo bố cục" })[0]);
    await waitFor(() =>
      expect(create).toHaveBeenCalledWith({
        slug: "product-layout",
        title: "Bố cục sản phẩm cửa hàng",
        page_type: "product",
      }),
    );

    fireEvent.click(screen.getByRole("button", { name: /Tạo bố cục theo danh mục/ }));
    const select = await screen.findByLabelText("Chọn danh mục");
    fireEvent.change(select, { target: { value: "4" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Tạo bố cục" }).at(-1)!);

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith({
        slug: "product-layout-category-4",
        title: "Bố cục danh mục Điện thoại",
        page_type: "product",
      }),
    );
  });
});
