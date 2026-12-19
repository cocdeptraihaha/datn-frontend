export interface Customer {
  id: number;
  name: string;
  email: string | null;
  phone: string;
  gender: string | null;
  loyalty_points: number;
  default_address: Record<string, unknown> | null;
  created_at: string;
  orders_count: number;
  total_spent: number;
  last_order_at: string | null;
}

export interface CustomerSummary {
  total_customers: number;
  buyers: number;
  total_spent: number;
}
