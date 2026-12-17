import { z } from "zod";

/**
 * Shared client-side contract for the Super Admin SaaS plan form. Rules mirror
 * the Laravel `StorePlanRequest` / `UpdatePlanRequest`:
 * - `name` required, string, max 255;
 * - `slug` optional, max 255 (uniqueness is server-only);
 * - `price` required, numeric, min 0;
 * - `interval` one of `month` | `year`;
 * - `trial_days` numeric >= 0 when present (mở rộng A4);
 * - `limits.*` numeric >= 0 when present;
 * - `features` an optional list of strings;
 * - `is_active` a boolean.
 */

export const PLAN_NAME_MAX = 255;
export const PLAN_SLUG_MAX = 255;

export const PLAN_INTERVALS = ["month", "year"] as const;
export type PlanInterval = (typeof PLAN_INTERVALS)[number];

export const planFormSchema = z.object({
  name: z
    .string()
    .superRefine((value, ctx) => {
      if (!value.trim()) {
        ctx.addIssue({ code: "custom", message: "Vui lòng nhập tên gói cước." });
        return;
      }
      if (value.length > PLAN_NAME_MAX) {
        ctx.addIssue({ code: "custom", message: `Tên gói cước tối đa ${PLAN_NAME_MAX} ký tự.` });
      }
    }),
  slug: z.string().superRefine((value, ctx) => {
    if (value.length > PLAN_SLUG_MAX) {
      ctx.addIssue({ code: "custom", message: `Slug tối đa ${PLAN_SLUG_MAX} ký tự.` });
    }
  }),
  price: nonNegativeAmountField("Vui lòng nhập giá gói cước."),
  interval: z.enum(PLAN_INTERVALS),
  trialDays: nonNegativeAmountField(),
  maxProducts: nonNegativeAmountField(),
  maxStorageMb: nonNegativeAmountField(),
  maxStaff: nonNegativeAmountField(),
  maxDomains: nonNegativeAmountField(),
  features: z.string(),
  isActive: z.boolean(),
});

export type PlanFormValues = z.infer<typeof planFormSchema>;

export const createEmptyPlanForm = (): PlanFormValues => ({
  name: "",
  slug: "",
  price: "0",
  interval: "month",
  trialDays: "0",
  maxProducts: "50",
  maxStorageMb: "500",
  maxStaff: "5",
  maxDomains: "1",
  features: "custom_domain, payment_gateways",
  isActive: true,
});

function nonNegativeAmountField(requiredMessage?: string) {
  return z.string().superRefine((raw, ctx) => {
    const value = typeof raw === "number" ? String(raw) : raw;
    const trimmed = value.trim();
    if (!trimmed) {
      if (requiredMessage) {
        ctx.addIssue({ code: "custom", message: requiredMessage });
      }
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed < 0) {
      ctx.addIssue({ code: "custom", message: "Giá trị phải là số không âm." });
    }
  });
}

/** Split the comma-separated features input into trimmed, non-empty entries. */
export const parsePlanFeatures = (raw: string): string[] =>
  raw
    .split(",")
    .map((feature) => feature.trim())
    .filter((feature) => feature.length > 0);

const toNumberOrUndefined = (raw: string): number | undefined => {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;
  return Number(trimmed);
};

/**
 * Build the request body. Mirrors the UI contract:
 * - an empty slug is omitted so the backend derives it from the name;
 * - limits and price are sent as numbers (blank becomes 0, as before);
 * - trial_days/limits mở rộng được backend bỏ qua nếu chưa khai báo rule.
 */
export const buildPlanPayload = (values: PlanFormValues) => ({
  name: values.name,
  slug: values.slug || undefined,
  price: Number(values.price),
  interval: values.interval,
  trial_days: toNumberOrUndefined(values.trialDays),
  limits: {
    max_products: Number(values.maxProducts),
    max_storage_mb: Number(values.maxStorageMb),
    max_staff: toNumberOrUndefined(values.maxStaff),
    max_domains: toNumberOrUndefined(values.maxDomains),
  },
  features: parsePlanFeatures(values.features),
  is_active: values.isActive,
});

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
  "limits.max_storage_mb": "maxStorageMb",
  "limits.max_staff": "maxStaff",
  "limits.max_domains": "maxDomains",
  features: "features",
  is_active: "isActive",
};

/** Map a Laravel 422 onto the plan form fields. */
export const mapPlanApiErrors = (
  errors: Record<string, string[] | string> | undefined,
): MappedPlanApiErrors => {
  const mapped: MappedPlanApiErrors = { fields: {}, unmapped: [] };
  if (!errors) return mapped;

  for (const [key, value] of Object.entries(errors)) {
    const message = firstMessage(value);
    if (!message) continue;

    const field = PLAN_FIELD_MAP[key];
    if (field) mapped.fields[field] = message;
    else mapped.unmapped.push(message);
  }

  return mapped;
};
