export type PaginationMeta = {
  current_page: number;
  last_page: number;
  per_page: number;
  total: number;
  first_page_url?: string | null;
  last_page_url?: string | null;
  next_page_url?: string | null;
  prev_page_url?: string | null;
  path?: string;
  links?: { url: string | null; label: string; active: boolean }[];
};

export const hasPagination = (meta: Record<string, unknown>): meta is Record<string, unknown> & PaginationMeta =>
  typeof meta.current_page === "number" && typeof meta.last_page === "number";
