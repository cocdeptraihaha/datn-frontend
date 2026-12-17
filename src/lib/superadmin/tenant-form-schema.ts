import { z } from "zod";
import type { ApiFieldErrors } from "@/lib/superadmin/api";
import { firstFieldError } from "@/lib/superadmin/api";

export const tenantCreateSchema = z.object({
  storeName: z
    .string()
    .superRefine((value, ctx) => {
      if (!value.trim()) ctx.addIssue({ code: "custom", message: "Vui lòng nhập tên cửa hàng." });
      else if (value.trim().length > 180) {
        ctx.addIssue({ code: "custom", message: "Tên cửa hàng tối đa 180 ký tự." });
      }
    }),
  ownerEmail: z.string().superRefine((value, ctx) => {
    const trimmed = value.trim();
    if (!trimmed) {
      ctx.addIssue({ code: "custom", message: "Vui lòng nhập email chủ sở hữu." });
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      ctx.addIssue({ code: "custom", message: "Email chủ sở hữu không hợp lệ." });
    }
  }),
  slug: z.string().superRefine((value, ctx) => {
    const slug = value.trim().toLowerCase();
    if (!slug) {
      ctx.addIssue({ code: "custom", message: "Vui lòng nhập slug cửa hàng." });
      return;
    }
    if (!/^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])?$/.test(slug)) {
      ctx.addIssue({
        code: "custom",
        message: "Slug gồm chữ thường, số và gạch nối (3–63 ký tự, không bắt đầu/kết thúc bằng gạch nối).",
      });
    }
  }),
  planId: z.string(),
});

export type TenantCreateValues = z.infer<typeof tenantCreateSchema>;

export const createEmptyTenantForm = (): TenantCreateValues => ({
  storeName: "",
  ownerEmail: "",
  slug: "",
  planId: "",
});

export const validateTenantCreate = (values: TenantCreateValues): Partial<Record<keyof TenantCreateValues, string>> => {
  const errors: Partial<Record<keyof TenantCreateValues, string>> = {};
  const parsed = tenantCreateSchema.safeParse(values);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      const path = issue.path[0] as keyof TenantCreateValues | undefined;
      if (path && !errors[path]) errors[path] = issue.message;
    }
  }
  if (values.planId && !/^[1-9]\d*$/.test(values.planId)) {
    errors.planId = "Gói cước không hợp lệ.";
  }
  return errors;
};

/**
 * Payload POST /superadmin/tenants theo backend/docs/sa-api.md:
 * `{store_name, slug, owner_email, plan_id?, idempotency_key?}`. Backend tự
 * ưu tiên tenant từ pool và fallback tạo mới khi pool rỗng.
 */
export const buildTenantCreatePayload = (values: TenantCreateValues, idempotencyKey?: string) => ({
  store_name: values.storeName.trim(),
  slug: values.slug.trim().toLowerCase(),
  owner_email: values.ownerEmail.trim().toLowerCase(),
  plan_id: values.planId ? Number(values.planId) : undefined,
  idempotency_key: idempotencyKey,
});

const TENANT_FIELD_MAP: Record<string, keyof TenantCreateValues> = {
  store_name: "storeName",
  owner_email: "ownerEmail",
  owner_user_id: "ownerEmail",
  slug: "slug",
  domain: "slug",
  plan_id: "planId",
};

export const mapTenantCreateErrors = (
  errors: ApiFieldErrors,
): Partial<Record<keyof TenantCreateValues, string>> => {
  const mapped: Partial<Record<keyof TenantCreateValues, string>> = {};
  for (const field of Object.keys(TENANT_FIELD_MAP) as Array<keyof typeof TENANT_FIELD_MAP>) {
    const message = firstFieldError(errors, field);
    if (message) mapped[TENANT_FIELD_MAP[field]] = message;
  }
  return mapped;
};
