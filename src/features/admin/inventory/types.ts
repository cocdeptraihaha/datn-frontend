export interface InventoryLevel {
  id: number;
  location_id: number;
  variant_id: number;
  on_hand: number;
  committed: number;
  available: number;
  incoming: number;
  location?: { id: number; name: string } | null;
  variant?: { id: number; sku: string; product_id: number } | null;
}

export interface InventoryMovement {
  id: number;
  variant_id: number;
  location_id: number;
  quantity_delta: number;
  balance_before: number | null;
  balance_after: number;
  action_type: string;
  created_at: string | null;
  location: { id: number; name: string } | null;
  variant: { id: number; sku: string; product_id: number; product_name: string | null } | null;
  reference: {
    kind: "after_sale_request" | "demo_seed" | "legacy_stock_quantity";
    id: string | null;
  } | null;
}

export interface InventoryLocation {
  id: number;
  name: string;
}
