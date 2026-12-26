import { z } from "zod";
import {
  COMMERCIAL_PLAN_LIMITS,
  PLAN_AI_FEATURES,
  getPlanAiMode,
  getPlanFeatureLabels,
  nonnegativeSafeInteger,
  normalizePlanFeatures,
  readPlanLimit,
  type PlanFeatures,
  type PlanLimits,
} from "@/lib/plan-entitlement-display";

export const PLAN_NAME_MAX = 255;
export const PLAN_SLUG_MAX = 255;
export const PLAN_INTERVALS = ["month", "year"] as const;
export type PlanInterval = (typeof PLAN_INTERVALS)[number];
const aiMode = z.enum(["default", "enabled", "disabled"]);

function nonNegativeAmountField(requiredMessage?: string) {
  return z.string().superRefine((raw, ctx) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      if (requiredMessage) ctx.addIssue({ code: "custom", message: requiredMessage });
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0) {
      ctx.addIssue({ code: "custom", message: "Giá trị phải là số không âm." });
    }
  });
}

function optionalIntegerField(maximum?: number) {
  return z.string().superRefine((raw, ctx) => {
    if (!raw.trim()) return;
    const value = nonnegativeSafeInteger(raw);
    if (value === null) {
      ctx.addIssue({ code: "custom", message: "Giới hạn phải là số nguyên không âm." });
    } else if (maximum !== undefined && value > maximum) {
      ctx.addIssue({ code: "custom", message: "Giá trị tối đa " + maximum + "." });
    }
  });
}

export const planFormSchema = z.object({
  name: z.string().superRefine((value, ctx) => {
    if (!value.trim()) {
      ctx.addIssue({ code: "custom", message: "Vui lòng nhập tên gói cước." });
      return;
    }
    if (value.length > PLAN_NAME_MAX) {
      ctx.addIssue({ code: "custom", message: "Tên gói cước tối đa " + PLAN_NAME_MAX + " ký tự." });
    }
  }),
  slug: z.string().superRefine((value, ctx) => {
    if (value.length > PLAN_SLUG_MAX) {
      ctx.addIssue({ code: "custom", message: "Slug tối đa " + PLAN_SLUG_MAX + " ký tự." });
    }
  }),
  price: nonNegativeAmountField("Vui lòng nhập giá gói cước."),
  interval: z.enum(PLAN_INTERVALS),
  trialDays: optionalIntegerField(365),
  maxProducts: optionalIntegerField(2147483647),
  maxStorageMb: optionalIntegerField(2147483647),
  maxStaff: optionalIntegerField(2147483647),
  features: z.string().superRefine((raw, ctx) => {
    const labels = parsePlanFeatures(raw);
    if (labels.length > 100 || labels.some((label) => Array.from(label).length > 255)) {
      ctx.addIssue({ code: "custom", message: "Tối đa 100 mô tả, mỗi mô tả không quá 255 ký tự." });
    }
  }),
  ai_admin: aiMode,
  ai_puck: aiMode,
  ai_storefront: aiMode,
  isActive: z.boolean(),
});

export type PlanFormValues = z.infer<typeof planFormSchema>;

export const createEmptyPlanForm = (): PlanFormValues => ({
  name: "",
  slug: "",
  price: "0",
  interval: "month",
  trialDays: "0",
  maxProducts: "",
  maxStorageMb: "",
  maxStaff: "",
  features: "",
  ai_admin: "default",
  ai_puck: "default",
  ai_storefront: "default",
  isActive: true,
});

type ExistingPlanForm = {
  name: string;
  slug: string;
  price: string | number;
  interval: string;
  trial_days?: number | null;
  limits?: PlanLimits;
  features?: PlanFeatures;
  is_active: boolean;
};

const limitInputValue = (value: unknown): string =>
  value === undefined || value === null ? "" : String(value);

export function planFormValuesFor(plan: ExistingPlanForm | null): PlanFormValues {
  if (!plan) return createEmptyPlanForm();
  return {
    name: plan.name,
    slug: plan.slug,
    price: String(plan.price ?? 0),
    interval: plan.interval === "year" ? "year" : "month",
    trialDays: String(plan.trial_days ?? 0),
    maxProducts: limitInputValue(readPlanLimit(plan.limits, "products")),
    maxStaff: limitInputValue(readPlanLimit(plan.limits, "staff")),
    maxStorageMb: limitInputValue(readPlanLimit(plan.limits, "storage_mb")),
    features: getPlanFeatureLabels(plan.features).join("\n"),
    ai_admin: getPlanAiMode(plan.features, "ai_admin"),
    ai_puck: getPlanAiMode(plan.features, "ai_puck"),
    ai_storefront: getPlanAiMode(plan.features, "ai_storefront"),
    isActive: plan.is_active,
  };
}

/** One line per label keeps commas inside legitimate old descriptions. */
export const parsePlanFeatures = (raw: string): string[] =>
  Array.from(new Set(raw.split(/\r?\n/).map((label) => label.trim()).filter(Boolean)));

const toNumberOrUndefined = (raw: string): number | undefined => {
  const trimmed = raw.trim();
  return trimmed ? Number(trimmed) : undefined;
};

export function buildPlanPayload(values: PlanFormValues, existingPlan?: ExistingPlanForm | null) {
  const limits: Record<string, number | null> = {};
  let limitsChanged = !existingPlan;
  for (const field of COMMERCIAL_PLAN_LIMITS) {
    const raw = values[field.formKey].trim();
    const previous = readPlanLimit(existingPlan?.limits, field.key);
    if (existingPlan && raw === limitInputValue(previous).trim()) continue;
    // Edit only touched commercial fields; the server merges with the prior
    // configuration, preserving existing legacy and monitoring-only values.
    limits[field.canonical] = raw === "" ? null : Number(raw);
    limitsChanged = true;
  }

  const features = {
    ...normalizePlanFeatures(existingPlan?.features),
    labels: parsePlanFeatures(values.features),
  };
  for (const { key } of PLAN_AI_FEATURES) {
    const selection = values[key];
    if (selection === "default") delete features[key];
    else features[key] = selection === "enabled";
  }

  return {
    name: values.name.trim(),
    slug: values.slug.trim() || undefined,
    price: Number(values.price),
    interval: values.interval,
    trial_days: toNumberOrUndefined(values.trialDays),
    ...(limitsChanged ? { limits } : {}),
    features,
    is_active: values.isActive,
  };
}

export type MappedPlanApiErrors = {
  fields: Partial<Record<keyof PlanFormValues, string>>;
  unmapped: string[];
};

const firstMessage = (value: string[] | string | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : typeof value === "string" ? value : undefined;

const PLAN_FIELD_MAP: Record<string, keyof PlanFormValues> = {
  name: "name",
  slug: "slug",
  price: "price",
  interval: "interval",
  trial_days: "trialDays",
  "limits.max_products": "maxProducts",
  "limits.products": "maxProducts",
  "limits.max_storage_mb": "maxStorageMb",
  "limits.storage_mb": "maxStorageMb",
  "limits.max_staff": "maxStaff",
  "limits.staff": "maxStaff",
  "features.ai_admin": "ai_admin",
  "features.ai_puck": "ai_puck",
  "features.ai_storefront": "ai_storefront",
  features: "features",
  is_active: "isActive",
};

export const mapPlanApiErrors = (
  errors: Record<string, string[] | string> | undefined,
): MappedPlanApiErrors => {
  const mapped: MappedPlanApiErrors = { fields: {}, unmapped: [] };
  if (!errors) return mapped;

  for (const [key, value] of Object.entries(errors)) {
    const message = firstMessage(value);
    if (!message) continue;
    const field = PLAN_FIELD_MAP[key] ?? (key.startsWith("features.labels") ? "features" : undefined);
    if (field) mapped.fields[field] = message;
    else mapped.unmapped.push(message);
  }
  return mapped;
};
