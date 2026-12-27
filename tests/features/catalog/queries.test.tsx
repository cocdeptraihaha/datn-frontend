import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import type { Mock } from "vitest";
import { QueryClientProvider } from "@tanstack/react-query";
import api from "@/lib/api";
import { queryKeys } from "@/lib/query-keys";
import { createTestQueryClient } from "../../support/test-utils";
import {
  useCategoriesQuery,
  useProductQuery,
  useProductReviewsQuery,
  useProductsQuery,
  useTenantInfoQuery,
} from "@/features/catalog/queries";

vi.mock("@/lib/api", () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

const getRequest = api.get as unknown as Mock;

const makeWrapper = () => {
  const queryClient = createTestQueryClient();
  const Wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
  return { queryClient, Wrapper };
};

describe("catalog queries", () => {
  beforeEach(() => {
    getRequest.mockReset();
  });

  it("loads tenant info under the stable tenant key", async () => {
    getRequest.mockResolvedValue({ data: { data: { status: "active" } } });
    const { queryClient, Wrapper } = makeWrapper();

    const { result } = renderHook(() => useTenantInfoQuery(), { wrapper: Wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(getRequest).toHaveBeenCalledWith("/tenant-info");
    expect(queryClient.getQueryData(queryKeys.tenantInfo(window.location.hostname))).toEqual({
      data: { status: "active" },
    });
  });

  it("passes list params to categories and products without changing keys", async () => {
    getRequest.mockResolvedValue({ data: { data: [] } });
    const { queryClient, Wrapper } = makeWrapper();

    const { result: categories } = renderHook(
      () => useCategoriesQuery({ page: 2 }),
      { wrapper: Wrapper },
    );
    const { result: products } = renderHook(
      () => useProductsQuery({ search: "ao", sort: "relevance" }),
      { wrapper: Wrapper },
    );

    await waitFor(() => expect(categories.current.isSuccess).toBe(true));
    await waitFor(() => expect(products.current.isSuccess).toBe(true));

    expect(getRequest).toHaveBeenCalledWith("/categories", { params: { page: 2 } });
    expect(getRequest).toHaveBeenCalledWith("/products", {
      params: { search: "ao", sort: "relevance" },
    });
    expect(queryClient.getQueryData(queryKeys.categories({ page: 2 }))).toBeDefined();
    expect(
      queryClient.getQueryData(queryKeys.products({ search: "ao", sort: "relevance" })),
    ).toBeDefined();
  });

  it("keeps product and review detail keys per identifier", async () => {
    getRequest.mockResolvedValue({ data: { data: { id: 7 } } });
    const { queryClient, Wrapper } = makeWrapper();

    const { result: product } = renderHook(() => useProductQuery("slug-7"), {
      wrapper: Wrapper,
    });
    const { result: reviews } = renderHook(() => useProductReviewsQuery(7), {
      wrapper: Wrapper,
    });

    await waitFor(() => expect(product.current.isSuccess).toBe(true));
    await waitFor(() => expect(reviews.current.isSuccess).toBe(true));

    expect(getRequest).toHaveBeenCalledWith("/products/slug-7");
    expect(getRequest).toHaveBeenCalledWith("/products/7/reviews");
    expect(queryClient.getQueryData(queryKeys.product("slug-7"))).toBeDefined();
    expect(queryClient.getQueryData(queryKeys.reviews(7))).toBeDefined();
  });

  it("honors the enabled flag for catalog searches", () => {
    const { Wrapper } = makeWrapper();

    const { result } = renderHook(() => useProductsQuery({ search: "ao" }, false), {
      wrapper: Wrapper,
    });

    expect(result.current.fetchStatus).toBe("idle");
    expect(getRequest).not.toHaveBeenCalled();
  });
});
