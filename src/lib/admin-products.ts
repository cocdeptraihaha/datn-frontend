import type { ListParams } from "@/lib/query-keys";

export interface AdminProductRow {
  id: number;
  name: string;
  slug: string;
  brand: string | null;
  base_price: string | number;
  is_active: boolean;
  category_id?: number | null;
  category?: { id: number; name: string } | null;
  thumbnail?: { media: { url: string } } | null;
  variants?: Array<{
    id: number;
    sku: string;
    price: string | number;
    stock_quantity: number;
    options_summary?: Record<string, string>;
  }>;
}

export function matchesAdminProduct(row: AdminProductRow, { search, category_id }: ListParams) {
  if (category_id && String(row.category_id ?? row.category?.id) !== String(category_id)) return false;
  if (typeof search !== "string" || !search) return true;
  const term = search.toLowerCase();
  return [row.name, row.brand, ...(row.variants ?? []).map(({ sku }) => sku)]
    .some((value) => value?.toLowerCase().includes(term));
}
