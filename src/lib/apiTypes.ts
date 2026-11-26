/**
 * Type dùng chung cho payload API.
 *
 * Kiểu của từng entity (ProductDto, OrderDto, ...) được thêm vào đây
 * theo từng module khi module đó được chuyển sang envelope `{data, meta}`.
 */

/** Các field Laravel luôn trả kèm khi có phân trang. */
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

/** Dấu hiệu một `meta` có kèm thông tin phân trang. */
export const hasPagination = (meta: Record<string, unknown>): meta is Record<string, unknown> & PaginationMeta =>
  typeof meta.current_page === "number" && typeof meta.last_page === "number";
