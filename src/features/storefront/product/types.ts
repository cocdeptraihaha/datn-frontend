export interface ProductVariant {
  id: number;
  sku: string;
  price: string | number;
  compare_at_price?: string | number | null;
  stock_quantity: number;
  available?: number | null;
  options_summary?: Record<string, string> | null;
  attribute_values?: Array<{
    id: number;
    value: string;
    label?: string | null;
    color_code?: string | null;
    attribute?: { id: number; name: string; code: string } | null;
  }>;
}

export interface ProductMediaEntry {
  variant_id?: number | null;
  media?: { url: string; original_name?: string };
}

export interface ProductDetail {
  id: number;
  name: string;
  slug: string;
  brand?: string | null;
  base_price: string | number;
  description?: string | null;
  specs?: Record<string, unknown> | null;
  category?: { id: number; name: string; slug: string } | null;
  thumbnail?: ProductMediaEntry | null;
  images?: ProductMediaEntry[];
  variants?: ProductVariant[];
}

export const PRODUCT_FALLBACK_IMAGE =
  "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=800&auto=format&fit=crop&q=60";
