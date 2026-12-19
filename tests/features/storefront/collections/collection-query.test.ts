import { describe, expect, it } from "vitest";
import {
  BASE_SORT_OPTIONS,
  SEARCH_SORT_OPTIONS,
  buildCollectionUrl,
  resolveCollectionQuery,
} from "@/features/storefront/collections/collection-query";

const params = (search: string) => new URLSearchParams(search);

describe("resolveCollectionQuery", () => {
  it("defaults to latest sort and page 1", () => {
    const state = resolveCollectionQuery(params(""));

    expect(state).toMatchObject({
      searchQuery: "",
      hasSearch: false,
      sort: "latest",
      page: 1,
      preservedSort: "",
      defaultSort: "latest",
    });
    expect(state.sortOptions).toBe(BASE_SORT_OPTIONS);
  });

  it("defaults search results to relevance and rejects unknown sorts", () => {
    const state = resolveCollectionQuery(params("search=chao&sort=unknown&page=2"));

    expect(state).toMatchObject({
      searchQuery: "chao",
      hasSearch: true,
      sort: "relevance",
      page: 2,
      preservedSort: "",
      defaultSort: "relevance",
    });
    expect(state.sortOptions).toBe(SEARCH_SORT_OPTIONS);
  });

  it("keeps a valid explicit sort and floors invalid pages", () => {
    const state = resolveCollectionQuery(params("sort=price_desc&page=0"));

    expect(state.sort).toBe("price_desc");
    expect(state.preservedSort).toBe("price_desc");
    expect(state.page).toBe(1);
  });
});

describe("buildCollectionUrl", () => {
  const current = { searchQuery: "chao", preservedSort: "price_asc" };

  it("preserves search and sort when changing pages", () => {
    expect(buildCollectionUrl("/collections/all", { page: 3 }, current)).toBe(
      "/collections/all?search=chao&sort=price_asc&page=3",
    );
    expect(buildCollectionUrl("/collections/all", { page: 1 }, current)).toBe(
      "/collections/all?search=chao&sort=price_asc",
    );
  });

  it("drops the sort when the default is selected", () => {
    expect(buildCollectionUrl("/collections/all", { sort: null }, current)).toBe(
      "/collections/all?search=chao",
    );
  });

  it("keeps the active search when switching category", () => {
    expect(buildCollectionUrl("/collections/ao", { page: 1 }, current)).toBe(
      "/collections/ao?search=chao&sort=price_asc",
    );
  });
});
