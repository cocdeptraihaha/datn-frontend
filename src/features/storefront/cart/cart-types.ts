export interface CartItemData {
  id: number;
  variant_id: number;
  quantity: number;
  variant: {
    id: number;
    sku: string;
    price: string | number;
    stock_quantity: number;
    options_summary?: Record<string, string> | null;
    product: {
      id: number;
      name: string;
      slug: string;
      thumbnail?: { media?: { url: string } } | null;
    };
  };
}
