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

export interface InventoryLocation {
  id: number;
  name: string;
}
