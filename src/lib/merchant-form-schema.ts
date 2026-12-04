import { z } from "zod";

import { nullableNumberInput } from "./product-form-schema";
import { STAFF_PERMISSION_GROUPS, type StaffGroupKey } from "./staffPermissions";

/**
 * Declarative schemas for the merchant business write forms. Primitive bounds
 * come from the tenant schema and the matching Laravel requests:
 * - `categories.name/slug` and `attributes.*` are varchar(255)
 * - `locations.code` is varchar(50)
 * - `discounts.value/min_requirement` is decimal(10,2)
 * - integer columns (usage_limit, stock, qty) are signed 32-bit
 * Server validation stays authoritative; these rules only surface the obvious
 * mistakes before a request is sent.
 */

export const TEXT_MAX = 255;
export const LOCATION_CODE_MAX = 50;
export const DISCOUNT_MONEY_MAX = 99_999_999.99;
export const INTEGER_MAX = 2_147_483_647;

export { nullableNumberInput };

/**
 * A field that starts blank (null) but must be a number after validation.
 * The default value is therefore typed as `number | null` (z.input) while the
 * parsed value is `number` (z.output).
 */
const requiredNumeric = (base: z.ZodNumber, requiredMessage: string) =>
  base
    .nullable()
    .refine((value) => value !== null, requiredMessage)
    .transform((value) => value ?? 0);

const requiredText = (max: number, message: string, maxMessage: string) =>
  z.string().trim().min(1, message).max(max, maxMessage);

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export const categoryFormSchema = z.object({
  name: requiredText(
    TEXT_MAX,
    "Vui lòng nhập tên danh mục.",
    `Tên danh mục tối đa ${TEXT_MAX} ký tự.`,
  ),
  slug: z
    .string()
    .trim()
    .max(TEXT_MAX, `Đường dẫn tối đa ${TEXT_MAX} ký tự.`),
  parent_id: z.string(),
});

export type CategoryFormValues = z.infer<typeof categoryFormSchema>;

// ---------------------------------------------------------------------------
// Variant attributes and values
// ---------------------------------------------------------------------------

export const ATTRIBUTE_TYPES = ["select", "color", "text", "number"] as const;

export const attributeFormSchema = z.object({
  name: requiredText(
    TEXT_MAX,
    "Vui lòng nhập tên hiển thị.",
    `Tên hiển thị tối đa ${TEXT_MAX} ký tự.`,
  ),
  code: requiredText(
    TEXT_MAX,
    "Vui lòng nhập mã code.",
    `Mã code tối đa ${TEXT_MAX} ký tự.`,
  ),
  type: z.enum(ATTRIBUTE_TYPES, { error: "Loại thuộc tính không hợp lệ." }),
});

export const attributeValueFormSchema = z.object({
  value: requiredText(
    TEXT_MAX,
    "Vui lòng nhập giá trị.",
    `Giá trị tối đa ${TEXT_MAX} ký tự.`,
  ),
  label: z.string().trim().max(TEXT_MAX, `Nhãn tối đa ${TEXT_MAX} ký tự.`),
  color_code: z.string().trim().max(50, "Mã màu tối đa 50 ký tự."),
});

export type AttributeFormValues = z.infer<typeof attributeFormSchema>;
export type AttributeValueFormValues = z.infer<typeof attributeValueFormSchema>;

// ---------------------------------------------------------------------------
// Locations
// ---------------------------------------------------------------------------

const requiredAdminCode = (message: string, invalidMessage: string) =>
  requiredNumeric(
    z
      .number({ error: message })
      .int(invalidMessage)
      .positive(message),
    message,
  );

export const locationFormSchema = z.object({
  name: requiredText(
    TEXT_MAX,
    "Vui lòng nhập tên kho.",
    `Tên kho tối đa ${TEXT_MAX} ký tự.`,
  ),
  code: requiredText(
    LOCATION_CODE_MAX,
    "Vui lòng nhập mã kho.",
    `Mã kho tối đa ${LOCATION_CODE_MAX} ký tự.`,
  ),
  province_code: requiredAdminCode(
    "Vui lòng chọn tỉnh/thành.",
    "Tỉnh/thành không hợp lệ.",
  ),
  ward_code: requiredAdminCode(
    "Vui lòng chọn phường/xã.",
    "Phường/xã không hợp lệ.",
  ),
  street: z.string().trim().max(TEXT_MAX, `Địa chỉ tối đa ${TEXT_MAX} ký tự.`),
});

export type LocationFormInput = z.input<typeof locationFormSchema>;
export type LocationFormOutput = z.output<typeof locationFormSchema>;

// ---------------------------------------------------------------------------
// Inventory adjustment
// ---------------------------------------------------------------------------

export const inventoryAdjustSchema = z.object({
  type: z.enum(["add", "subtract"], { error: "Kiểu điều chỉnh không hợp lệ." }),
  qty: requiredNumeric(
    z
      .number({ error: "Vui lòng nhập số lượng hợp lệ." })
      .int("Số lượng phải là số nguyên.")
      .min(1, "Số lượng phải lớn hơn 0.")
      .max(INTEGER_MAX, "Số lượng vượt quá giới hạn cho phép."),
    "Vui lòng nhập số lượng hợp lệ.",
  ),
});

export type InventoryAdjustFormInput = z.input<typeof inventoryAdjustSchema>;
export type InventoryAdjustFormOutput = z.output<typeof inventoryAdjustSchema>;

// ---------------------------------------------------------------------------
// Discounts
// ---------------------------------------------------------------------------

export const DISCOUNT_TYPES = ["percentage", "fixed"] as const;

export const discountFormSchema = z
  .object({
    code: requiredText(
      TEXT_MAX,
      "Vui lòng nhập mã giảm giá.",
      `Mã giảm giá tối đa ${TEXT_MAX} ký tự.`,
    ),
    type: z.enum(DISCOUNT_TYPES, { error: "Loại giảm giá không hợp lệ." }),
    value: requiredNumeric(
      z
        .number({ error: "Vui lòng nhập mức giảm." })
        .min(0, "Mức giảm phải là số không âm, tối đa 2 chữ số thập phân.")
        .max(DISCOUNT_MONEY_MAX, "Mức giảm vượt quá giới hạn cho phép.")
        .multipleOf(0.01, "Mức giảm phải là số không âm, tối đa 2 chữ số thập phân."),
      "Vui lòng nhập mức giảm.",
    ),
    minOrderValue: z
      .number({ error: "Giá trị tối thiểu phải là số không âm, tối đa 2 chữ số thập phân." })
      .min(0, "Giá trị tối thiểu phải là số không âm, tối đa 2 chữ số thập phân.")
      .max(DISCOUNT_MONEY_MAX, "Giá trị tối thiểu vượt quá giới hạn cho phép.")
      .multipleOf(0.01, "Giá trị tối thiểu phải là số không âm, tối đa 2 chữ số thập phân.")
      .nullable(),
    usageLimit: z
      .number({ error: "Giới hạn sử dụng phải là số nguyên dương." })
      .int("Giới hạn sử dụng phải là số nguyên dương.")
      .min(1, "Giới hạn sử dụng phải là số nguyên dương.")
      .max(INTEGER_MAX, "Giới hạn sử dụng vượt quá giới hạn cho phép.")
      .nullable(),
    startDate: z.string(),
    endDate: z.string(),
  })
  .superRefine((values, ctx) => {
    if (values.type === "percentage" && values.value > 100) {
      ctx.addIssue({
        code: "custom",
        message: "Phần trăm giảm tối đa là 100%.",
        path: ["value"],
      });
    }
    if (
      values.startDate &&
      values.endDate &&
      values.endDate < values.startDate
    ) {
      ctx.addIssue({
        code: "custom",
        message: "Ngày kết thúc phải bằng hoặc sau ngày bắt đầu.",
        path: ["endDate"],
      });
    }
  });

export type DiscountFormInput = z.input<typeof discountFormSchema>;
export type DiscountFormOutput = z.output<typeof discountFormSchema>;

// ---------------------------------------------------------------------------
// Staff
// ---------------------------------------------------------------------------

const STAFF_GROUP_KEYS = STAFF_PERMISSION_GROUPS.map(
  (group) => group.key,
) as [StaffGroupKey, ...StaffGroupKey[]];

const staffGroupsSchema = z
  .array(z.enum(STAFF_GROUP_KEYS, { error: "Nhóm quyền không hợp lệ." }))
  .min(1, "Chọn ít nhất một nhóm quyền.");

export const staffInviteSchema = z.object({
  name: requiredText(
    TEXT_MAX,
    "Vui lòng nhập họ tên.",
    `Họ tên tối đa ${TEXT_MAX} ký tự.`,
  ),
  email: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập email.")
    .max(TEXT_MAX, `Email tối đa ${TEXT_MAX} ký tự.`)
    .email("Email không đúng định dạng."),
  groups: staffGroupsSchema,
});

export const staffPermissionSchema = z.object({ groups: staffGroupsSchema });

export type StaffInviteFormValues = z.infer<typeof staffInviteSchema>;
export type StaffPermissionFormValues = z.infer<typeof staffPermissionSchema>;

// ---------------------------------------------------------------------------
// Laravel 422 mapping
// ---------------------------------------------------------------------------

export type ApiValidationErrors = Record<string, string[] | string>;

export type MerchantMappedErrors = {
  fields: Array<{ path: string; message: string }>;
  unmapped: string[];
};

const firstMessage = (value: string[] | string | undefined) =>
  Array.isArray(value) ? value[0] : typeof value === "string" ? value : undefined;

/**
 * Map Laravel 422 keys to RHF paths using a page-supplied resolver. Returning
 * `null` keeps the message in `unmapped` for a form-level alert.
 */
export const mapMerchantApiErrors = (
  errors: ApiValidationErrors | undefined,
  resolvePath: (path: string) => string | null,
): MerchantMappedErrors => {
  const fields: MerchantMappedErrors["fields"] = [];
  const unmapped: string[] = [];
  if (!errors) return { fields, unmapped };

  for (const [path, value] of Object.entries(errors)) {
    const message = firstMessage(value);
    if (!message) continue;
    const resolved = resolvePath(path);
    if (resolved) fields.push({ path: resolved, message });
    else unmapped.push(message);
  }
  return { fields, unmapped };
};

export const pickFieldPaths =
  (allowed: string[]) =>
  (path: string): string | null =>
    allowed.includes(path) ? path : null;

/** `groups` and `groups.N` both belong to the group picker. */
export const groupFieldPaths =
  (allowed: string[]) =>
  (path: string): string | null => {
    if (path === "groups" || path.startsWith("groups.")) return "groups";
    return allowed.includes(path) ? path : null;
  };
