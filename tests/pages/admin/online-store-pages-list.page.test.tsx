import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import OnlineStorePagesPage from "@/app/(app)/admin/online-store/pages/page";

const { pages, accessState, queryState } = vi.hoisted(() => ({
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
  accessState: {
    can: (): boolean => true,
    loading: false,
  },
  queryState: {
    data: [] as unknown,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  },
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
  useAdminAccess: () => accessState,
}));

vi.mock("@/features/admin/queries", () => ({
  sitePagesQueryOptions: { queryKey: ["admin", "site-pages"], queryFn: async () => [] }
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => queryState,
}));

describe("OnlineStorePagesPage", () => {
  beforeEach(() => {
    accessState.can = () => true;
    accessState.loading = false;
    queryState.data = pages;
    queryState.isLoading = false;
    queryState.isError = false;
    queryState.refetch.mockReset();
  });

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

  it("shows loading, permission and catalog error states", () => {
    accessState.loading = true;
    const accessLoading = render(<OnlineStorePagesPage />);
    expect(screen.getByText("Đang tải danh sách trang...")).toBeTruthy();
    accessLoading.unmount();

    accessState.loading = false;
    queryState.isLoading = true;
    const queryLoading = render(<OnlineStorePagesPage />);
    expect(screen.getByText("Đang tải danh sách trang...")).toBeTruthy();
    queryLoading.unmount();

    queryState.isLoading = false;
    accessState.can = () => false;
    const denied = render(<OnlineStorePagesPage />);
    expect(screen.getByText("Bạn không có quyền thiết kế trang cửa hàng.")).toBeTruthy();
    denied.unmount();

    accessState.can = () => true;
    queryState.isError = true;
    render(<OnlineStorePagesPage />);
    expect(screen.getByText("Không tải được danh sách trang.")).toBeTruthy();
  });

  it("links an existing collection layout to its editor", () => {
    queryState.data = [
      ...pages,
      {
        slug: "collection-layout",
        title: "Bố cục bộ sưu tập",
        page_type: "collection",
        draft_version: 1,
        published_version: 1,
        published_at: null,
        updated_at: null,
        has_unpublished_changes: false,
      },
    ];
    render(<OnlineStorePagesPage />);

    expect(screen.getByRole("link", { name: /Mở trình chỉnh sửa/ }).getAttribute("href")).toBe(
      "/admin/online-store/pages/collection-layout",
    );
  });
});
