import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import { createSitePage, saveSitePageDraft } from "@/page-builder/services/site-pages";
import OnlineStorePagesPage from "@/app/(app)/admin/online-store/pages/page";

const { apiGet, queryState, routerPush, toastError, defaultProductLayout, createDefaultProductLayoutMock } =
  vi.hoisted(() => ({
    apiGet: vi.fn(),
    queryState: {
      data: [] as unknown[],
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    },
    routerPush: vi.fn(),
    toastError: vi.fn(),
    defaultProductLayout: {
      content: [
        {
          type: "ProductHeading",
          props: { id: "product-heading", title: "Tên sản phẩm" },
        },
      ],
      root: { props: { title: "Trang chi tiết sản phẩm" } },
    },
    createDefaultProductLayoutMock: vi.fn(),
  }));

createDefaultProductLayoutMock.mockImplementation(() => defaultProductLayout);

vi.mock("next/link", () => ({
  default: ({
    children,
    onClick,
    ...props
  }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a
      {...props}
      onClick={(event) => {
        event.preventDefault();
        onClick?.(event);
      }}
    >
      {children}
    </a>
  ),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: routerPush }),
}));
vi.mock("@/components/admin/AdminAccessProvider", () => ({
  useAdminAccess: () => ({ can: () => true, loading: false }),
}));
vi.mock("@/features/admin/queries", () => ({
  sitePagesQueryOptions: { queryKey: ["admin", "site-pages"], queryFn: async () => [] }
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => queryState,
}));
vi.mock("@/lib/api", () => ({ default: { get: apiGet } }));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: toastError },
}));
vi.mock("@/page-builder/services/site-pages", () => ({
  createSitePage: vi.fn(),
  saveSitePageDraft: vi.fn(),
}));
vi.mock("@/page-builder/extra/product-layouts", () => ({
  createDefaultProductLayout: createDefaultProductLayoutMock,
}));

const create = createSitePage as unknown as Mock;
const saveDraft = saveSitePageDraft as unknown as Mock;

const existingLayoutPage = {
  slug: "product-layout",
  title: "Trang chi tiết sản phẩm",
  page_type: "product",
  draft_version: 4,
  published_version: 2,
  published_at: null,
  updated_at: null,
  has_unpublished_changes: true,
};

describe("OnlineStorePagesPage creation flows", () => {
  beforeEach(() => {
    create.mockReset();
    saveDraft.mockReset();
    apiGet.mockReset();
    queryState.data = [];
    queryState.isLoading = false;
    queryState.isError = false;
    queryState.refetch.mockReset();
    routerPush.mockReset();
    toastError.mockReset();
    createDefaultProductLayoutMock.mockClear();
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

  it("opens an existing product layout immediately without mutations", () => {
    queryState.data = [existingLayoutPage];

    render(<OnlineStorePagesPage />);

    const editLink = screen.getByRole("link", { name: /Chỉnh sửa/ });
    expect(editLink.getAttribute("href")).toBe("/admin/online-store/pages/product-layout");
    expect(screen.getByLabelText("Có thay đổi chưa xuất bản")).toBeTruthy();

    fireEvent.click(editLink);

    expect(create).not.toHaveBeenCalled();
    expect(saveDraft).not.toHaveBeenCalled();
    expect(createDefaultProductLayoutMock).not.toHaveBeenCalled();
    expect(routerPush).not.toHaveBeenCalled();
  });

  it("creates a missing product layout, saves the default draft, and opens the editor", async () => {
    create.mockResolvedValue({
      slug: "product-layout",
      title: "Trang chi tiết sản phẩm",
      page_type: "product",
      draft_version: 5,
      published_version: null,
    });
    saveDraft.mockResolvedValue({
      slug: "product-layout",
      title: "Trang chi tiết sản phẩm",
      page_type: "product",
      draft_version: 6,
      published_version: null,
      has_unpublished_changes: true,
    });

    render(<OnlineStorePagesPage />);

    fireEvent.click(screen.getByRole("button", { name: /Chỉnh sửa/ }));

    await waitFor(() =>
      expect(create).toHaveBeenCalledWith({
        slug: "product-layout",
        title: "Trang chi tiết sản phẩm",
        page_type: "product",
      }),
    );
    await waitFor(() =>
      expect(saveDraft).toHaveBeenCalledWith("product-layout", defaultProductLayout, 5),
    );
    await waitFor(() =>
      expect(routerPush).toHaveBeenCalledWith("/admin/online-store/pages/product-layout"),
    );
    expect(create).toHaveBeenCalledTimes(1);
    expect(saveDraft).toHaveBeenCalledTimes(1);
  });

  it("prevents double initialization clicks while the request is pending", async () => {
    let resolveCreate: (value: unknown) => void = () => {};
    create.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveCreate = resolve;
        }),
    );
    saveDraft.mockResolvedValue({
      slug: "product-layout",
      title: "Trang chi tiết sản phẩm",
      page_type: "product",
      draft_version: 2,
      published_version: null,
    });

    render(<OnlineStorePagesPage />);

    const editButton = screen.getByRole("button", { name: /Chỉnh sửa/ });
    fireEvent.click(editButton);
    fireEvent.click(editButton);

    expect(create).toHaveBeenCalledTimes(1);
    expect((editButton as HTMLButtonElement).disabled).toBe(true);

    resolveCreate({
      slug: "product-layout",
      title: "Trang chi tiết sản phẩm",
      page_type: "product",
      draft_version: 1,
    });

    await waitFor(() =>
      expect(routerPush).toHaveBeenCalledWith("/admin/online-store/pages/product-layout"),
    );
  });

  it("handles product layout creation errors without saving or navigating", async () => {
    create.mockRejectedValue({
      response: { status: 422, data: { message: "Đường dẫn đã tồn tại." } },
    });

    render(<OnlineStorePagesPage />);

    fireEvent.click(screen.getByRole("button", { name: /Chỉnh sửa/ }));

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect((await screen.findByRole("alert")).textContent).toContain("Đường dẫn đã tồn tại.");
    expect(saveDraft).not.toHaveBeenCalled();
    expect(createDefaultProductLayoutMock).not.toHaveBeenCalled();
    expect(routerPush).not.toHaveBeenCalled();
    expect(queryState.refetch).toHaveBeenCalled();
    expect((screen.getByRole("button", { name: /Chỉnh sửa/ }) as HTMLButtonElement).disabled).toBe(
      false,
    );
  });

  it("keeps a created page safe when saving the default draft fails", async () => {
    create.mockResolvedValue({
      slug: "product-layout",
      title: "Trang chi tiết sản phẩm",
      page_type: "product",
      draft_version: 3,
      published_version: null,
    });
    saveDraft.mockRejectedValue({
      response: { status: 409, data: { message: "Phiên bản đã thay đổi." } },
    });

    render(<OnlineStorePagesPage />);

    fireEvent.click(screen.getByRole("button", { name: /Chỉnh sửa/ }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toContain(
      "Trang chi tiết sản phẩm đã được tạo nhưng chưa lưu được bố cục mặc định",
    );
    expect(create).toHaveBeenCalledTimes(1);
    expect(saveDraft).toHaveBeenCalledTimes(1);
    expect(routerPush).not.toHaveBeenCalled();

    const editLink = await screen.findByRole("link", { name: /Chỉnh sửa/ });
    expect(editLink.getAttribute("href")).toBe("/admin/online-store/pages/product-layout");
    fireEvent.click(editLink);
    expect(create).toHaveBeenCalledTimes(1);
    expect(saveDraft).toHaveBeenCalledTimes(1);
  });

  it("closes the create panel and validates title, reserved and duplicate slugs", async () => {
    queryState.data = [
      {
        slug: "gioi-thieu",
        title: "Giới thiệu",
        page_type: "content",
        draft_version: 1,
        published_version: null,
        published_at: null,
        updated_at: null,
        has_unpublished_changes: true,
      },
    ];

    render(<OnlineStorePagesPage />);

    fireEvent.click(screen.getByRole("button", { name: /Tạo trang mới/ }));
    expect(screen.getByLabelText(/Đường dẫn/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Hủy" }));
    expect(screen.queryByLabelText(/Đường dẫn/)).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Tạo trang mới/ }));
    fireEvent.change(screen.getByLabelText(/Đường dẫn/), {
      target: { value: "gioi-thieu" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Tạo trang" }));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Vui lòng nhập tiêu đề trang.",
    );

    fireEvent.change(screen.getByLabelText(/Tiêu đề/), { target: { value: "Sản phẩm" } });
    fireEvent.change(screen.getByLabelText(/Đường dẫn/), {
      target: { value: "product-layout" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Tạo trang" }));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Đường dẫn này dành riêng cho bố cục sản phẩm hoặc bộ sưu tập.",
    );

    fireEvent.change(screen.getByLabelText(/Đường dẫn/), {
      target: { value: "gioi-thieu" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Tạo trang" }));
    expect((await screen.findByRole("alert")).textContent).toContain(
      "Đường dẫn này đã có trang khác sử dụng.",
    );
    expect(create).not.toHaveBeenCalled();
  });

  it("creates the collection layout and keeps category overrides under Nâng cao", async () => {
    create.mockResolvedValue({
      slug: "collection-layout",
      title: "Bố cục bộ sưu tập",
      page_type: "collection",
      draft_version: 1,
      published_version: null,
    });

    render(<OnlineStorePagesPage />);

    expect(screen.queryByRole("button", { name: /Tạo bố cục theo danh mục/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Nâng cao/ }));
    expect(screen.getByRole("button", { name: /Tạo bố cục theo danh mục/ })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Tạo bố cục" }));
    await waitFor(() =>
      expect(create).toHaveBeenCalledWith({
        slug: "collection-layout",
        title: "Bố cục bộ sưu tập",
        page_type: "collection",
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
