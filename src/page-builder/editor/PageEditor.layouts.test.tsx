import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Mock } from "vitest";
import { QueryWrapper } from "@/test-utils";
import PageEditor from "./PageEditor";
import {
  createSitePage,
  fetchSitePage,
  fetchSitePageVersions,
  restoreSitePageVersion,
  saveSitePageDraft,
} from "@/page-builder/services/site-pages";

const { puckData, apiGet } = vi.hoisted(() => ({
  puckData: { current: null as unknown as { content: Array<{ type: string }> } },
  apiGet: vi.fn(),
}));

vi.mock("@puckeditor/core", () => ({
  Puck: ({
    data,
    overrides,
  }: {
    data: { content: Array<{ type: string }> };
    overrides?: { headerActions?: (props: { children: React.ReactNode }) => React.ReactNode };
  }) => {
    puckData.current = data;
    return (
      <div data-testid="puck">
        {overrides?.headerActions ? overrides.headerActions({ children: null }) : null}
      </div>
    );
  },
  usePuck: () => ({ appState: { data: puckData.current }, dispatch: vi.fn() }),
}));

vi.mock("next/link", () => ({
  default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a {...props}>{children}</a>
  ),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  usePathname: () => "/admin/online-store/pages/product-layout",
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));
vi.mock("@/lib/api", () => ({ default: { get: apiGet } }));
vi.mock("@/page-builder/services/site-pages", () => ({
  fetchSitePage: vi.fn(),
  saveSitePageDraft: vi.fn(),
  publishSitePage: vi.fn(),
  fetchSitePageVersions: vi.fn(),
  restoreSitePageVersion: vi.fn(),
  createSitePage: vi.fn(),
  isConflictError: (error: unknown) =>
    (error as { response?: { status?: number } })?.response?.status === 409,
}));

const fetchPage = fetchSitePage as unknown as Mock;
const saveDraft = saveSitePageDraft as unknown as Mock;
const fetchVersions = fetchSitePageVersions as unknown as Mock;
const restoreVersion = restoreSitePageVersion as unknown as Mock;
const createPage = createSitePage as unknown as Mock;

const basePage = {
  slug: "product-layout",
  title: "Bố cục sản phẩm cửa hàng",
  page_type: "product",
  draft_data: {
    content: [{ type: "ProductHeading", props: { id: "h1", headingLevel: "h1" } }],
    root: { props: { title: "Bố cục sản phẩm cửa hàng" } },
  },
  draft_version: 4,
  published_version: 3,
  published_at: "2026-12-01T00:00:00Z",
  updated_at: null,
  has_unpublished_changes: true,
  unpublished_changes: [],
};

describe("PageEditor layout features", () => {
  beforeEach(() => {
    fetchPage.mockReset();
    saveDraft.mockReset();
    fetchVersions.mockReset();
    restoreVersion.mockReset();
    createPage.mockReset();
    apiGet.mockReset();
    apiGet.mockImplementation(async (url: string) => {
      if (url === "/admin/products") {
        return {
          data: {
            data: [
              { id: 9, name: "Sản phẩm mẫu", category_id: 4 },
              { id: 10, name: "Sản phẩm khác", category_id: 5 },
            ],
          },
        };
      }
      if (url === "/admin/categories") {
        return {
          data: {
            data: [
              { id: 4, name: "Danh mục mẫu", slug: "danh-muc-mau" },
              { id: 5, name: "Danh mục khác", slug: "danh-muc-khac" },
            ],
          },
        };
      }
      if (url.startsWith("/admin/products/")) {
        return {
          data: {
            data: {
              id: 9,
              name: "Sản phẩm mẫu",
              slug: "san-pham-mau",
              base_price: 100000,
              variants: [],
            },
          },
        };
      }
      return { data: { data: [] } };
    });
  });

  afterEach(() => cleanup());

  it("switches preview device, applies a theme preset and saves the draft", async () => {
    fetchPage.mockResolvedValue(basePage);
    saveDraft.mockResolvedValue({ ...basePage, draft_version: 5 });

    render(
      <QueryWrapper>
        <PageEditor slug="product-layout" />
      </QueryWrapper>,
    );

    expect(await screen.findByRole("heading", { name: "Bố cục sản phẩm cửa hàng" })).toBeTruthy();
    expect(screen.getByTestId("puck-preview-frame").getAttribute("data-preview-device")).toBe(
      "desktop",
    );

    fireEvent.click(screen.getByRole("button", { name: "Điện thoại" }));
    expect(screen.getByTestId("puck-preview-frame").getAttribute("data-preview-device")).toBe(
      "mobile",
    );

    fireEvent.click(screen.getByRole("button", { name: /Mẫu bố cục/ }));
    fireEvent.click(await screen.findByText("Điện tử & công nghệ"));
    fireEvent.click(screen.getByRole("button", { name: "Dùng mẫu này" }));
    fireEvent.click(screen.getByRole("button", { name: "Áp dụng mẫu" }));

    await waitFor(() => {
      const serialized = JSON.stringify(puckData.current.content);
      expect(serialized).toContain("ProductGallery");
      expect(serialized).toContain("ProductPurchase");
    });

    fireEvent.click(screen.getByRole("button", { name: /Lưu nháp/ }));
    await waitFor(() =>
      expect(saveDraft).toHaveBeenCalledWith(
        "product-layout",
        expect.objectContaining({
          content: expect.arrayContaining([expect.objectContaining({ type: "ProductDescription" })]),
        }),
        4,
        "Bố cục sản phẩm cửa hàng",
      ),
    );
  });

  it("loads published history and restores a version into the draft", async () => {
    fetchPage.mockResolvedValue(basePage);
    fetchVersions.mockResolvedValue([
      { version: 3, published_at: "2026-12-01T00:00:00Z" },
      { version: 2, published_at: "2026-11-20T00:00:00Z" },
    ]);
    const restored = {
      ...basePage,
      title: "Bố cục đã khôi phục",
      draft_version: 5,
      draft_data: {
        content: [{ type: "ProductPrice", props: { id: "price-restored" } }],
        root: { props: { title: "Bố cục đã khôi phục" } },
      },
    };
    restoreVersion.mockResolvedValue(restored);

    render(
      <QueryWrapper>
        <PageEditor slug="product-layout" />
      </QueryWrapper>,
    );

    await screen.findByRole("heading", { name: "Bố cục sản phẩm cửa hàng" });
    fireEvent.click(screen.getByRole("button", { name: /Lịch sử xuất bản/ }));

    expect(await screen.findByText("Bản xuất bản #3")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: /Khôi phục thành nháp/ })[0]);

    await waitFor(() => expect(restoreVersion).toHaveBeenCalledWith("product-layout", 3, 4));
    expect(await screen.findByRole("heading", { name: "Bố cục đã khôi phục" })).toBeTruthy();
    expect(puckData.current.content[0].type).toBe("ProductPrice");
  });

  it("previews shop/category/product layouts using real admin product data", async () => {
    fetchPage.mockResolvedValue(basePage);

    const first = render(
      <QueryWrapper>
        <PageEditor slug="product-layout" />
      </QueryWrapper>,
    );

    await screen.findByRole("heading", { name: "Bố cục sản phẩm cửa hàng" });
    const productSelect = screen.getByLabelText("Xem trước sản phẩm") as HTMLSelectElement;
    await waitFor(() => expect(productSelect.value).toBe("9"));
    expect(apiGet).toHaveBeenCalledWith("/admin/products", expect.anything());

    fireEvent.change(screen.getByLabelText("Xem trước danh mục"), { target: { value: "5" } });
    await waitFor(() => expect(productSelect.value).toBe("10"));
    await waitFor(() => expect(apiGet).toHaveBeenCalledWith("/admin/products/10"));
    first.unmount();

    fetchPage.mockResolvedValue({ ...basePage, slug: "product-layout-category-4" });
    render(
      <QueryWrapper>
        <PageEditor slug="product-layout-category-4" />
      </QueryWrapper>,
    );
    const categoryPageProduct = (await screen.findByLabelText(
      "Xem trước sản phẩm",
    )) as HTMLSelectElement;
    await waitFor(() => expect(categoryPageProduct.value).toBe("9"));
    expect((screen.getByLabelText("Xem trước danh mục") as HTMLSelectElement).value).toBe("4");
    cleanup();

    fetchPage.mockResolvedValue({ ...basePage, slug: "product-layout-product-10" });
    render(
      <QueryWrapper>
        <PageEditor slug="product-layout-product-10" />
      </QueryWrapper>,
    );
    const productPageProduct = (await screen.findByLabelText(
      "Xem trước sản phẩm",
    )) as HTMLSelectElement;
    expect(productPageProduct.value).toBe("10");
    await waitFor(() => expect(apiGet).toHaveBeenCalledWith("/admin/products/10"));
  });

  it("creates a missing reserved layout as an empty draft", async () => {
    fetchPage
      .mockRejectedValueOnce({ response: { status: 404 } })
      .mockResolvedValueOnce({
        ...basePage,
        slug: "product-layout-category-4",
        page_type: "product",
        draft_data: { content: [], root: { props: {} } },
      });
    createPage.mockResolvedValue({
      ...basePage,
      slug: "product-layout-category-4",
      draft_data: { content: [], root: { props: {} } },
    });

    render(
      <QueryWrapper>
        <PageEditor slug="product-layout-category-4" />
      </QueryWrapper>,
    );

    expect(await screen.findByRole("heading", { name: "Bố cục sản phẩm theo danh mục #4" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tạo bố cục" }));

    await waitFor(() =>
      expect(createPage).toHaveBeenCalledWith({
        slug: "product-layout-category-4",
        title: "Bố cục sản phẩm theo danh mục #4",
        page_type: "product",
      }),
    );
    await waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(2));
  });
});
