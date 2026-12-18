import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import OnlineStorePagesPage from "./page";

const { pages } = vi.hoisted(() => ({
  pages: [
    {
      slug: "home",
      title: "Trang chủ",
      page_type: "home",
      draft_version: 7,
      published_version: 4,
      published_at: null,
      updated_at: null,
      has_unpublished_changes: true,
    },
    {
      slug: "about",
      title: "Giới thiệu",
      page_type: "content",
      draft_version: 2,
      published_version: 1,
      published_at: null,
      updated_at: null,
      has_unpublished_changes: false,
    },
  ],
}));

vi.mock("next/link", () => ({
  default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a {...props}>{children}</a>
  ),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/page-builder/extra/product-layouts", () => ({
  createDefaultProductLayout: vi.fn(() => ({
    content: [],
    root: { props: {} },
  })),
}));

vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => ({ can: () => true, loading: false }),
}));

vi.mock("@/lib/queries", () => ({
  sitePagesQueryOptions: { queryKey: ["admin", "site-pages"], queryFn: async () => [] },
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: pages, isLoading: false, isError: false, refetch: vi.fn() }),
}));

describe("OnlineStorePagesPage", () => {
  afterEach(() => cleanup());

  it("shows the ! marker without any version counters", () => {
    render(<OnlineStorePagesPage />);

    expect(screen.getByLabelText("Có thay đổi chưa xuất bản")).toBeTruthy();
    expect(screen.getByText("Nháp")).toBeTruthy();
    expect(screen.getByText("Đã xuất bản")).toBeTruthy();
    expect(screen.queryByText(/phiên bản/i)).toBeNull();
    expect(screen.queryByText(/\bv\d+\b/i)).toBeNull();
  });

  it("shows the product detail default page next to home even when missing", () => {
    render(<OnlineStorePagesPage />);

    expect(screen.getByRole("heading", { name: "Trang chủ" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Trang chi tiết sản phẩm" })).toBeTruthy();
    expect(screen.getAllByRole("link", { name: /Chỉnh sửa/ })[0].getAttribute("href")).toBe(
      "/admin/online-store/pages/home",
    );
    expect(screen.getByRole("button", { name: /Chỉnh sửa/ })).toBeTruthy();
  });
});
