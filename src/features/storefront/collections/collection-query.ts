export type CollectionSortOption = { value: string; label: string };

export const BASE_SORT_OPTIONS: CollectionSortOption[] = [
  { value: "latest", label: "Mới nhất" },
  { value: "price_asc", label: "Giá tăng dần" },
  { value: "price_desc", label: "Giá giảm dần" },
];

export const SEARCH_SORT_OPTIONS: CollectionSortOption[] = [
  { value: "relevance", label: "Liên quan nhất" },
  { value: "price_asc", label: "Giá tăng dần" },
  { value: "price_desc", label: "Giá giảm dần" },
];

export interface CollectionQueryState {
  searchQuery: string;
  hasSearch: boolean;
  sort: string;
  page: number;
  preservedSort: string;
  defaultSort: string;
  sortOptions: CollectionSortOption[];
}

type ReadableSearchParams = { get: (name: string) => string | null };

export function resolveCollectionQuery(params: ReadableSearchParams | null): CollectionQueryState {
  const searchQuery = params?.get("search")?.trim() ?? "";
  const hasSearch = searchQuery.length > 0;
  const rawSortParam = params?.get("sort") ?? "";
  const allowedSorts = hasSearch
    ? ["relevance", "price_asc", "price_desc"]
    : ["latest", "price_asc", "price_desc"];
  const sort = allowedSorts.includes(rawSortParam)
    ? rawSortParam
    : hasSearch
      ? "relevance"
      : "latest";
  const rawPage = Number(params?.get("page") ?? "1");
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? Math.floor(rawPage) : 1;
  const preservedSort = sort === rawSortParam ? rawSortParam : "";
  const defaultSort = hasSearch ? "relevance" : "latest";

  return {
    searchQuery,
    hasSearch,
    sort,
    page,
    preservedSort,
    defaultSort,
    sortOptions: hasSearch ? SEARCH_SORT_OPTIONS : BASE_SORT_OPTIONS,
  };
}

export interface CollectionUrlUpdates {
  search?: string | null;
  sort?: string | null;
  page?: number;
}

export function buildCollectionUrl(
  basePath: string,
  updates: CollectionUrlUpdates,
  current: { searchQuery: string; preservedSort: string },
): string {
  const params = new URLSearchParams();
  const nextSearch = updates.search === undefined ? current.searchQuery : updates.search;
  if (nextSearch?.trim()) params.set("search", nextSearch.trim());
  const nextSort = updates.sort === undefined ? current.preservedSort : updates.sort;
  if (nextSort) params.set("sort", nextSort);
  const nextPage = updates.page ?? 1;
  if (nextPage > 1) params.set("page", String(nextPage));
  const queryString = params.toString();
  return `${basePath}${queryString ? `?${queryString}` : ""}`;
}
