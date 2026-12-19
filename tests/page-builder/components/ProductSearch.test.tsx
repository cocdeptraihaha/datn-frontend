import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryWrapper } from "../../support/test-utils";
import ProductSearch from "@/page-builder/components/ProductSearch";

const { apiGet, pathState } = vi.hoisted(() => ({
  apiGet: vi.fn(),
  pathState: { path: "/admin/online-store/pages/home" },
}));

vi.mock("@/lib/api", () => ({
  default: { get: apiGet },
}));

vi.mock("next/navigation", () => ({
  usePathname: () => pathState.path,
}));

vi.mock("next/link", () => ({
  default: ({ children, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a {...props}>{children}</a>
  ),
}));

describe("ProductSearch data source", () => {
  beforeEach(() => {
    apiGet.mockReset();
    apiGet.mockResolvedValue({ data: { data: [] } });
  });

  afterEach(() => {
    cleanup();
    pathState.path = "/admin/online-store/pages/home";
  });

  it("queries the admin catalog inside the editor without changing its behavior", async () => {
    render(<ProductSearch title="Tìm" />, { wrapper: QueryWrapper });

    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "ao" } });

    await waitFor(() =>
      expect(apiGet).toHaveBeenCalledWith(
        "/admin/products",
        expect.objectContaining({ params: { per_page: 6, search: "ao" } }),
      ),
    );
  });

  it("debounces storefront remote search by 400ms and uses relevance sort", async () => {
    pathState.path = "/lshop";
    render(<ProductSearch title="Tìm" />, { wrapper: QueryWrapper });

    const input = screen.getByRole("searchbox");
    fireEvent.change(input, { target: { value: "quan" } });

    expect(apiGet).not.toHaveBeenCalled();
    expect(screen.getByRole("status").textContent).toContain("Đang tìm sản phẩm...");

    await waitFor(() =>
      expect(apiGet).toHaveBeenCalledWith(
        "/products",
        expect.objectContaining({
          params: { per_page: 6, search: "quan", sort: "relevance" },
        }),
      ),
    );
  });

  it("hides stale results while typing a new term and renders the new matches", async () => {
    pathState.path = "/lshop";
    apiGet.mockImplementation(
      async (url: string, config?: { params?: Record<string, unknown> }) => {
        if (url !== "/products") throw new Error(`unexpected GET ${url}`);
        const name = config?.params?.search === "quan" ? "Quần mới" : "Áo cũ";
        return {
          data: { data: [{ id: 1, name, slug: "sp-1", base_price: 100000, variants: [] }] },
        };
      },
    );

    render(<ProductSearch title="Tìm" />, { wrapper: QueryWrapper });
    const input = screen.getByRole("searchbox");

    fireEvent.change(input, { target: { value: "ao" } });
    expect(await screen.findByText("Áo cũ", {}, { timeout: 1500 })).toBeTruthy();

    fireEvent.change(input, { target: { value: "quan" } });
    expect(screen.queryByText("Áo cũ")).toBeNull();
    expect(screen.getByRole("status").textContent).toContain("Đang tìm sản phẩm...");

    expect(await screen.findByText("Quần mới", {}, { timeout: 1500 })).toBeTruthy();
    expect(screen.queryByText("Áo cũ")).toBeNull();
  });

  it("shows empty and error statuses for storefront search", async () => {
    pathState.path = "/lshop";
    const { unmount } = render(<ProductSearch title="Tìm" />, { wrapper: QueryWrapper });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "khong" } });

    await waitFor(
      () => expect(screen.getByRole("status").textContent).toContain("Không có sản phẩm phù hợp."),
      { timeout: 1500 },
    );
    unmount();

    apiGet.mockRejectedValue(new Error("network"));
    render(<ProductSearch title="Tìm" />, { wrapper: QueryWrapper });
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "loi" } });

    await waitFor(
      () =>
        expect(screen.getByRole("status").textContent).toContain(
          "Không tìm được sản phẩm. Vui lòng thử lại.",
        ),
      { timeout: 1500 },
    );
  });
});
