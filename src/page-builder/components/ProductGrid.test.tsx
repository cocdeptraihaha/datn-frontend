import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { QueryWrapper } from "@/test-utils";
import ProductGrid from "./ProductGrid";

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

vi.mock("@/components/storefront/ProductCard", () => ({
  default: ({ product }: { product: { name: string } }) => <div>{product.name}</div>,
}));

describe("ProductGrid data source", () => {
  beforeEach(() => {
    apiGet.mockReset();
  });

  afterEach(() => {
    cleanup();
    pathState.path = "/admin/online-store/pages/home";
  });

  it("uses the admin catalog endpoint inside the editor", async () => {
    apiGet.mockResolvedValue({
      data: { data: [{ id: 1, name: "Áo thun", slug: "ao-thun", base_price: 100000 }] },
    });

    render(<ProductGrid title="Sản phẩm" />, { wrapper: QueryWrapper });

    await waitFor(() =>
      expect(apiGet).toHaveBeenCalledWith(
        "/admin/products",
        expect.objectContaining({
          params: expect.objectContaining({ per_page: 8, is_active: 1 }),
        }),
      ),
    );
    expect(await screen.findByText("Áo thun")).toBeTruthy();
  });

  it("uses the public endpoint on the storefront", async () => {
    pathState.path = "/lshop";
    apiGet.mockResolvedValue({
      data: { products: { data: [{ id: 2, name: "Quần jean", slug: "quan-jean", base_price: 200000 }] } },
    });

    render(<ProductGrid title="Sản phẩm" />, { wrapper: QueryWrapper });

    await waitFor(() => expect(apiGet).toHaveBeenCalledWith("/products", expect.anything()));
    expect(await screen.findByText("Quần jean")).toBeTruthy();
  });

  it("forwards the category slug filter to the admin endpoint", async () => {
    apiGet.mockResolvedValue({ data: { data: [] } });

    render(<ProductGrid title="Sản phẩm" source="category" categorySlug="ao-thun" />, { wrapper: QueryWrapper });

    await waitFor(() =>
      expect(apiGet).toHaveBeenCalledWith(
        "/admin/products",
        expect.objectContaining({
          params: expect.objectContaining({ category_slug: "ao-thun" }),
        }),
      ),
    );
  });
});
