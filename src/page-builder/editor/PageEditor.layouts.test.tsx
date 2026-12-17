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

const { puckData, puckOnChange, puckMounts, puckProps, apiGet } = vi.hoisted(() => ({
  puckData: {
    current: null as unknown as {
      content: Array<{ type: string; props?: Record<string, unknown> }>;
      root: { props: { title?: string; theme?: Record<string, string> } };
    },
  },
  puckOnChange: { current: null as unknown as ((data: unknown) => void) | null },
  puckMounts: { current: 0 },
  puckProps: {
    current: null as unknown as {
      iframe?: { enabled?: boolean; syncHostStyles?: boolean };
      viewports?: Array<{ width: number | string }>;
      ui?: { viewports?: { current?: { width?: number | string }; controlsVisible?: boolean } };
    },
  },
  apiGet: vi.fn(),
}));

vi.mock("@puckeditor/core", async () => {
  const React = await import("react");
  const MockPuckContext = React.createContext<{
    dispatch: (action: unknown) => void;
    appState: { data: unknown };
  }>({
    dispatch: () => {},
    appState: { data: null as unknown },
  });

  const MockPuck = ({
    data,
    overrides,
    onChange,
    iframe,
    viewports,
    ui,
  }: {
    data: {
      content: Array<{ type: string; props?: Record<string, unknown> }>;
      root: { props: { title?: string; theme?: Record<string, string> } };
    };
    overrides?: {
      headerActions?: (props: { children: React.ReactNode }) => React.ReactNode;
      iframe?: React.ComponentType<{ children: React.ReactNode }>;
    };
    onChange?: (data: unknown) => void;
    iframe?: { enabled?: boolean; syncHostStyles?: boolean };
    viewports?: Array<{ width: number | string }>;
    ui?: { viewports?: { current?: { width?: number | string }; controlsVisible?: boolean } };
  }) => {
    const initialWidth = ui?.viewports?.current?.width ?? 1280;
    const [internalData, setInternalData] = React.useState(data);
    const [viewportWidth, setViewportWidth] = React.useState<number | string>(initialWidth);

    React.useEffect(() => {
      puckMounts.current += 1;
    }, []);

    const dispatch = React.useCallback((action: unknown) => {
      const next = action as {
        type?: string;
        ui?: { viewports?: { current?: { width?: number | string } } };
      };
      if (next?.type === "setUi" && next.ui?.viewports?.current?.width !== undefined) {
        setViewportWidth(next.ui.viewports.current.width);
      }
    }, []);

    puckData.current = internalData;
    puckProps.current = { iframe, viewports, ui };
    puckOnChange.current = (next: unknown) => {
      setInternalData(next as typeof data);
      onChange?.(next);
    };

    const Frame = overrides?.iframe;
    return (
      <MockPuckContext.Provider value={{ dispatch, appState: { data: internalData } }}>
        <div
          data-testid="puck"
          data-iframe-enabled={String(Boolean(iframe?.enabled))}
          data-viewport-width={String(viewportWidth)}
        >
          {overrides?.headerActions ? overrides.headerActions({ children: null }) : null}
          <div data-testid="puck-iframe-document" data-viewport-width={String(viewportWidth)}>
            {Frame ? (
              <Frame>
                <div data-testid="puck-iframe-inner" />
              </Frame>
            ) : null}
          </div>
        </div>
      </MockPuckContext.Provider>
    );
  };

  return {
    Puck: MockPuck,
    usePuck: () => React.useContext(MockPuckContext),
  };
});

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
    puckOnChange.current = null;
    puckMounts.current = 0;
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
    const frame = screen.getByTestId("puck-preview-frame");
    expect(frame.getAttribute("data-preview-device")).toBe("desktop");
    expect(frame.className).toContain("puck-editor-surface");
    expect(frame.className).not.toContain("app-light");
    expect(screen.getByTestId("puck-iframe-content").className).toContain("storefront-layout");
    expect(screen.getByTestId("puck-iframe-content").className).toContain("app-light");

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

  it("switches native iframe viewports without remounting, keeps edits and syncs merchant theme", async () => {
    fetchPage.mockResolvedValue(basePage);
    saveDraft.mockResolvedValue({ ...basePage, draft_version: 5 });

    render(
      <QueryWrapper>
        <PageEditor slug="product-layout" />
      </QueryWrapper>,
    );

    await screen.findByRole("heading", { name: "Bố cục sản phẩm cửa hàng" });
    const mountsBefore = puckMounts.current;

    expect(puckProps.current.iframe).toMatchObject({ enabled: true, syncHostStyles: true });
    expect(puckProps.current.viewports?.map((viewport) => viewport.width)).toEqual([
      390, 768, 1280,
    ]);
    expect(puckProps.current.ui?.viewports?.controlsVisible).toBe(false);
    expect(screen.getByTestId("puck").getAttribute("data-iframe-enabled")).toBe("true");
    expect(screen.getByTestId("puck-iframe-document").getAttribute("data-viewport-width")).toBe(
      "1280",
    );

    puckOnChange.current?.({
      ...puckData.current,
      content: [
        { type: "RichTextSection", props: { id: "edit-kept", title: "Giữ nháp", content: "Nội dung" } },
      ],
    });

    fireEvent.click(screen.getByRole("button", { name: "Điện thoại" }));
    await waitFor(() =>
      expect(screen.getByTestId("puck-iframe-document").getAttribute("data-viewport-width")).toBe(
        "390",
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Máy tính bảng" }));
    await waitFor(() =>
      expect(screen.getByTestId("puck-iframe-document").getAttribute("data-viewport-width")).toBe(
        "768",
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Máy tính" }));
    await waitFor(() =>
      expect(screen.getByTestId("puck-iframe-document").getAttribute("data-viewport-width")).toBe(
        "1280",
      ),
    );

    expect(puckMounts.current).toBe(mountsBefore);
    expect(puckData.current.content[0].props?.id).toBe("edit-kept");

    puckOnChange.current?.({
      ...puckData.current,
      root: {
        props: {
          ...puckData.current.root.props,
          theme: {
            primary: "#047857",
            accent: "#b45309",
            background: "#fefce8",
            surface: "#ffffff",
            foreground: "#0f172a",
          },
        },
      },
    });

    await waitFor(() =>
      expect(
        screen.getByTestId("puck-iframe-content").style.getPropertyValue("--tenant-primary"),
      ).toBe("#047857"),
    );
    expect(screen.getByTestId("puck-preview-frame").getAttribute("style")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Lưu nháp/ }));
    await waitFor(() =>
      expect(saveDraft).toHaveBeenCalledWith(
        "product-layout",
        expect.objectContaining({
          content: [
            expect.objectContaining({
              type: "RichTextSection",
              props: expect.objectContaining({ id: "edit-kept" }),
            }),
          ],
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
        root: { props: {} },
      },
    };
    restoreVersion.mockResolvedValue(restored);
    saveDraft.mockResolvedValue({ ...restored, draft_version: 6 });

    render(
      <QueryWrapper>
        <PageEditor slug="product-layout" />
      </QueryWrapper>,
    );

    await screen.findByRole("heading", { name: "Bố cục sản phẩm cửa hàng" });
    const mountsBeforeRestore = puckMounts.current;
    fireEvent.click(screen.getByRole("button", { name: /Lịch sử xuất bản/ }));

    expect(await screen.findByText("Bản xuất bản #3")).toBeTruthy();
    fireEvent.click(screen.getAllByRole("button", { name: /Khôi phục thành nháp/ })[0]);

    await waitFor(() => expect(restoreVersion).toHaveBeenCalledWith("product-layout", 3, 4));
    expect(await screen.findByRole("heading", { name: "Bố cục đã khôi phục" })).toBeTruthy();
    expect(puckData.current.content[0].type).toBe("ProductPrice");
    expect(puckData.current.root.props.title).toBe("Bố cục đã khôi phục");
    expect(puckMounts.current).toBe(mountsBeforeRestore + 1);

    fireEvent.click(screen.getByRole("button", { name: /Lưu nháp/ }));
    await waitFor(() =>
      expect(saveDraft).toHaveBeenCalledWith(
        "product-layout",
        {
          content: [{ type: "ProductPrice", props: { id: "price-restored" } }],
          root: { props: { title: "Bố cục đã khôi phục" } },
        },
        5,
        "Bố cục đã khôi phục",
      ),
    );
  });

  it("injects the saved page title when root title is blank on hydration", async () => {
    const customPage = {
      ...basePage,
      slug: "uu-dai-puck",
      title: "Ưu đãi Puck",
      page_type: "content",
      draft_data: { content: [], root: { props: {} } },
      draft_version: 2,
    };
    fetchPage.mockResolvedValue(customPage);
    saveDraft.mockResolvedValue({
      ...customPage,
      draft_version: 3,
      draft_data: { content: [], root: { props: { title: "Ưu đãi Puck" } } },
    });

    render(
      <QueryWrapper>
        <PageEditor slug="uu-dai-puck" />
      </QueryWrapper>,
    );

    expect(await screen.findByRole("heading", { name: "Ưu đãi Puck" })).toBeTruthy();
    expect(puckData.current.root.props.title).toBe("Ưu đãi Puck");

    fireEvent.click(screen.getByRole("button", { name: /Lưu nháp/ }));
    await waitFor(() =>
      expect(saveDraft).toHaveBeenCalledWith(
        "uu-dai-puck",
        { content: [], root: { props: { title: "Ưu đãi Puck" } } },
        2,
        "Ưu đãi Puck",
      ),
    );
  });

  it("retains explicit title edits after hydration", async () => {
    const customPage = {
      ...basePage,
      slug: "uu-dai-puck",
      title: "Ưu đãi Puck",
      page_type: "content",
      draft_data: { content: [], root: { props: {} } },
      draft_version: 2,
    };
    fetchPage.mockResolvedValue(customPage);
    saveDraft.mockResolvedValue({
      ...customPage,
      draft_version: 3,
      draft_data: { content: [], root: { props: { title: "Tiêu đề tùy chỉnh" } } },
    });

    render(
      <QueryWrapper>
        <PageEditor slug="uu-dai-puck" />
      </QueryWrapper>,
    );

    await screen.findByRole("heading", { name: "Ưu đãi Puck" });
    puckOnChange.current?.({
      content: [],
      root: { props: { ...puckData.current.root.props, title: "Tiêu đề tùy chỉnh" } },
    });
    fireEvent.click(screen.getByRole("button", { name: /Lưu nháp/ }));

    await waitFor(() =>
      expect(saveDraft).toHaveBeenCalledWith(
        "uu-dai-puck",
        { content: [], root: { props: { title: "Tiêu đề tùy chỉnh" } } },
        2,
        "Tiêu đề tùy chỉnh",
      ),
    );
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

  it("creates a missing reserved layout and injects the new page title into Puck", async () => {
    fetchPage
      .mockRejectedValueOnce({ response: { status: 404 } })
      .mockResolvedValueOnce({
        ...basePage,
        slug: "product-layout-category-4",
        title: "Ưu đãi Puck",
        page_type: "product",
        draft_data: { content: [], root: { props: {} } },
      });
    createPage.mockResolvedValue({
      ...basePage,
      slug: "product-layout-category-4",
      title: "Ưu đãi Puck",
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
    expect(await screen.findByRole("heading", { name: "Ưu đãi Puck" })).toBeTruthy();
    expect(puckData.current.root.props.title).toBe("Ưu đãi Puck");
  });
});
