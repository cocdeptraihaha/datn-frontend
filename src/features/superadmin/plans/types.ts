export interface PlanItem {
  id: number;
  name: string;
  slug: string;
  price: number;
  interval: string;
  trial_days?: number | null;
  limits: {
    max_products?: number;
    max_storage_mb?: number;
    max_staff?: number;
    max_domains?: number;
  } | null;
  features: string[] | null;
  is_active: boolean;
  subscriptions_count?: number;
}

export const formatLimit = (value?: number | null) => {
  if (value === undefined || value === null) return "Không giới hạn";
  return Number(value).toLocaleString("vi-VN");
};
