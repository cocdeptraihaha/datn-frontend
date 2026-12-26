import { formatPlanLimit, type PlanFeatures, type PlanLimits } from "@/lib/plan-entitlement-display";

export interface PlanItem {
  id: number;
  name: string;
  slug: string;
  price: number;
  interval: string;
  trial_days?: number | null;
  limits: PlanLimits;
  features: PlanFeatures;
  is_active: boolean;
  subscriptions_count?: number;
}

export const formatLimit = formatPlanLimit;
