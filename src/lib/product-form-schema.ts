import { z } from "zod";

export const PRODUCT_NAME_MAX = 255;
export const PRODUCT_SLUG_MAX = 255;
export const PRODUCT_BRAND_MAX = 255;
export const PRODUCT_SKU_MAX = 255;

export const SPEC_TEMPLATE_NAME_MAX = 100;
export const SPEC_TEMPLATE_LABELS_MAX = 50;
export const SPEC_TEMPLATE_LABEL_MAX = 160;

export const MONEY_MAX = 999_999_999_999.99;
export const STOCK_MAX = 2_147_483_647;

export const nullableNumberInput = (value: unknown): number | null =>
  value === "" || value === null || value === undefined ? null : Number(value);

export type ProductSpecFormValue = { key: string; value: string };

export type ProductVariantFormValue = {
  id?: number;
  sku: string;
  price: number | null;
  compare_at_price: number | null;
  stock_quantity: number | null;
  attribute_value_ids: number[];
  attributeValuesLoaded?: boolean;
  originalAttributeValueIds?: number[];
  isDeleted?: boolean;
  imageFile?: File | null;
};

export type ProductFormValues = {
  name: string;
  slug: string;
  category_id: string;
  brand: string;
  base_price: number | null;
  description: string;
  is_active: boolean;
  hasVariants: boolean;
  specs: ProductSpecFormValue[];
  variants: ProductVariantFormValue[];
};

export const createEmptyProductForm = (): ProductFormValues => ({
  name: "",
  slug: "",
  category_id: "",
  brand: "",
  base_price: null,
  description: "",
  is_active: true,
  hasVariants: false,
  specs: [
    { key: "material", value: "" },
    { key: "origin", value: "" },
  ],
  variants: [],
});

const textField = ({
  required,
  max,
  requiredMessage,
  maxMessage,
}: {
  required: boolean;
  max: number;
  requiredMessage?: string;
  maxMessage: string;
}) => {
  const base = z.string().trim().max(max, maxMessage);
  return required
    ? base.min(1, requiredMessage ?? maxMessage)
    : base;
};

const moneyField = ({
  required,
  label,
  requiredMessage,
}: {
  required: boolean;
  label: string;
  requiredMessage?: string;
}) => {
  const typeMessage = requiredMessage ?? `Vui lòng nhập ${label.toLowerCase()}.`;
  const base = z
    .number({ error: typeMessage })
    .min(0, `${label} phải là số không âm.`)
    .max(MONEY_MAX, `${label} vượt quá giới hạn cho phép.`);
  return required ? base : base.nullable();
};

const stockField = z
  .number({ error: "Tồn kho phải là số nguyên không âm." })
  .int("Tồn kho phải là số nguyên không âm.")
  .min(0, "Tồn kho phải là số nguyên không âm.")
  .max(STOCK_MAX, "Tồn kho vượt quá giới hạn cho phép.")
  .nullable();

const variantFieldSchema = z.object({
  id: z.number().optional(),
  sku: textField({
    required: true,
    max: PRODUCT_SKU_MAX,
    requiredMessage: "Vui lòng nhập mã SKU.",
    maxMessage: `Mã SKU tối đa ${PRODUCT_SKU_MAX} ký tự.`,
  }),
  price: moneyField({
    required: true,
    label: "Giá bán",
    requiredMessage: "Vui lòng nhập giá bán.",
  }),
  compare_at_price: moneyField({
    required: false,
    label: "Giá so sánh",
  }),
  stock_quantity: stockField,
  attribute_value_ids: z.array(z.number()),
  isDeleted: z.boolean().optional(),
  imageFile: z.any().optional(),
});

export const productFormSchema = z
  .object({
    name: textField({
      required: true,
      max: PRODUCT_NAME_MAX,
      requiredMessage: "Vui lòng nhập tên sản phẩm.",
      maxMessage: `Tên sản phẩm tối đa ${PRODUCT_NAME_MAX} ký tự.`,
    }),
    slug: textField({
      required: false,
      max: PRODUCT_SLUG_MAX,
      maxMessage: `Đường dẫn tối đa ${PRODUCT_SLUG_MAX} ký tự.`,
    }),
    category_id: z.string(),
    brand: textField({
      required: false,
      max: PRODUCT_BRAND_MAX,
      maxMessage: `Thương hiệu tối đa ${PRODUCT_BRAND_MAX} ký tự.`,
    }),
    base_price: moneyField({
      required: true,
      label: "Giá cơ bản",
      requiredMessage: "Vui lòng nhập giá cơ bản.",
    }),
    description: z.string(),
    is_active: z.boolean(),
    hasVariants: z.boolean(),
    specs: z.array(z.object({ key: z.string(), value: z.string() })),
    variants: z.array(z.any()),
  })
  .superRefine((values, ctx) => {
    if (!values.hasVariants) return;

    const seen = new Map<string, number[]>();
    values.variants.forEach((variant: unknown, index: number) => {
      const candidate = variant as ProductVariantFormValue;
      if (candidate?.isDeleted) return;

      const parsed = variantFieldSchema.safeParse(variant);
      if (!parsed.success) {
        for (const issue of parsed.error.issues) {
          ctx.addIssue({
            code: "custom",
            message: issue.message,
            path: ["variants", index, ...issue.path],
          });
        }
      }

      const sku = typeof candidate?.sku === "string" ? candidate.sku.trim() : "";
      if (!sku) return;
      seen.set(sku, [...(seen.get(sku) ?? []), index]);
    });

    for (const indexes of seen.values()) {
      if (indexes.length < 2) continue;
      for (const index of indexes) {
        ctx.addIssue({
          code: "custom",
          message: "Mã SKU bị trùng trong danh sách.",
          path: ["variants", index, "sku"],
        });
      }
    }
  });

export type ProductVariantPayload = {
  id?: number;
  sku: string;
  price: number;
  compare_at_price?: number | null;
  stock_quantity: number;
  attribute_value_ids?: number[];
};

export type BuildVariantPayloadOptions = {
  mode?: "create" | "update";
  attributesLoaded?: boolean;
};

const sameIdSet = (left: number[], right: number[]) => {
  const normalizedLeft = Array.from(new Set(left)).sort((a, b) => a - b);
  const normalizedRight = Array.from(new Set(right)).sort((a, b) => a - b);
  return (
    normalizedLeft.length === normalizedRight.length &&
    normalizedLeft.every((value, index) => value === normalizedRight[index])
  );
};

const variantAttributeValueIds = (
  variant: ProductVariantFormValue,
  options: Required<BuildVariantPayloadOptions>,
): number[] | undefined => {
  const current = variant.attribute_value_ids ?? [];
  if (options.mode === "create") return current;
  if (typeof variant.id !== "number") return current;
  if (!options.attributesLoaded) return undefined;
  if (!variant.attributeValuesLoaded) {
    return current.length > 0 ? current : undefined;
  }
  const original = variant.originalAttributeValueIds ?? [];
  if (!sameIdSet(current, original)) return current;
  return original.length > 0 ? current : undefined;
};

export const buildVariantPayloads = (
  values: ProductFormValues,
  options?: BuildVariantPayloadOptions,
): ProductVariantPayload[] => {
  const resolvedOptions: Required<BuildVariantPayloadOptions> = {
    mode: options?.mode ?? "create",
    attributesLoaded: options?.attributesLoaded ?? true,
  };

  if (values.hasVariants && values.variants.length > 0) {
    return values.variants
      .filter((variant) => !variant.isDeleted)
      .map((variant) => {
        const attributeValueIds = variantAttributeValueIds(
          variant,
          resolvedOptions,
        );
        return {
          ...(typeof variant.id === "number" ? { id: variant.id } : {}),
          sku: variant.sku,
          price: variant.price ?? 0,
          // `0` is a real compare-at price; only blank (null) means "none".
          compare_at_price: variant.compare_at_price ?? null,
          stock_quantity: variant.stock_quantity ?? 0,
          ...(attributeValueIds !== undefined
            ? { attribute_value_ids: attributeValueIds }
            : {}),
        };
      });
  }

  return [
    {
      sku: `${(values.slug || values.name || "PRD").substring(0, 6).toUpperCase()}-DEF`,
      price: values.base_price ?? 0,
      stock_quantity: 100,
      attribute_value_ids: [],
    },
  ];
};

export const mapVariantPayloadIndexes = (
  values: ProductFormValues,
): number[] => {
  if (!values.hasVariants || values.variants.length === 0) return [];
  return values.variants.reduce<number[]>((indexes, variant, index) => {
    if (!variant.isDeleted) indexes.push(index);
    return indexes;
  }, []);
};

export const specsToRecord = (
  rows: ProductSpecFormValue[],
): Record<string, string> => {
  const specs: Record<string, string> = {};
  rows.forEach((row) => {
    const key = row.key.trim();
    const value = row.value.trim();
    if (key && value) specs[key] = value;
  });
  return specs;
};

export type SpecTemplateLabelsResult = { labels: string[]; error: string | null };

export const parseSpecTemplateLabels = (
  raw: string,
): SpecTemplateLabelsResult => {
  const lines = raw.split("\n");
  const labels: string[] = [];
  const seen = new Set<string>();

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (line.length === 0) {
      if (
        labels.length === 0 ||
        lines.slice(index + 1).some((rest) => rest.trim().length > 0)
      ) {
        return { labels: [], error: `Dòng ${index + 1} không được để trống.` };
      }
      continue;
    }
    if (line.length > SPEC_TEMPLATE_LABEL_MAX) {
      return {
        labels: [],
        error: `Dòng ${index + 1} vượt quá ${SPEC_TEMPLATE_LABEL_MAX} ký tự.`,
      };
    }
    const key = line.trim().normalize("NFC").toLowerCase();
    if (seen.has(key)) {
      return { labels: [], error: `Nhãn “${line}” bị trùng.` };
    }
    seen.add(key);
    labels.push(line);
  }

  if (labels.length === 0) return { labels: [], error: "Cần ít nhất một nhãn." };
  if (labels.length > SPEC_TEMPLATE_LABELS_MAX) {
    return {
      labels: [],
      error: `Chỉ được tối đa ${SPEC_TEMPLATE_LABELS_MAX} nhãn.`,
    };
  }
  return { labels, error: null };
};

export const specTemplateNameSchema = textField({
  required: true,
  max: SPEC_TEMPLATE_NAME_MAX,
  requiredMessage: "Tên mẫu không được để trống.",
  maxMessage: `Tên mẫu tối đa ${SPEC_TEMPLATE_NAME_MAX} ký tự.`,
});

export const specTemplateLabelsSchema = z.string().superRefine((raw, ctx) => {
  const parsed = parseSpecTemplateLabels(raw);
  if (parsed.error) ctx.addIssue({ code: "custom", message: parsed.error });
});

export const specTemplateSchema = z.object({
  name: specTemplateNameSchema,
  labels: specTemplateLabelsSchema,
});

export type SpecTemplateFormValues = z.infer<typeof specTemplateSchema>;

export type LaravelValidationErrors = Record<string, string[] | string>;

export type MappedApiErrors = {
  fields: Array<{ path: string; message: string }>;
  unmapped: string[];
};

const firstMessage = (value: string[] | string | undefined) =>
  Array.isArray(value) ? value[0] : typeof value === "string" ? value : undefined;

const PRODUCT_FIELDS = new Set([
  "name",
  "slug",
  "category_id",
  "brand",
  "base_price",
  "description",
  "is_active",
]);

const VARIANT_FIELD = /^variants\.(\d+)\.(sku|price|compare_at_price|stock_quantity|attribute_value_ids)(?:\.\d+)?$/;
const SPEC_FIELD = /^specs\.\d+\.(key|value)$/;

const normalizeProductPath = (
  path: string,
  variantIndexMap?: number[],
): string | null => {
  if (PRODUCT_FIELDS.has(path)) return path;
  const variant = path.match(VARIANT_FIELD);
  if (variant) {
    const payloadIndex = Number(variant[1]);
    const rowIndex = variantIndexMap?.[payloadIndex] ?? payloadIndex;
    return `variants.${rowIndex}.${variant[2]}`;
  }
  if (SPEC_FIELD.test(path)) return path;
  return null;
};

export const mapProductApiErrors = (
  errors: LaravelValidationErrors | undefined,
  options?: { variantIndexMap?: number[] },
): MappedApiErrors => {
  const fields: MappedApiErrors["fields"] = [];
  const unmapped: string[] = [];
  if (!errors) return { fields, unmapped };

  for (const [path, value] of Object.entries(errors)) {
    const message = firstMessage(value);
    if (!message) continue;
    const normalized = normalizeProductPath(path, options?.variantIndexMap);
    if (normalized) fields.push({ path: normalized, message });
    else unmapped.push(message);
  }
  return { fields, unmapped };
};

export const mapSpecTemplateApiErrors = (
  errors: LaravelValidationErrors | undefined,
): MappedApiErrors => {
  const fields: MappedApiErrors["fields"] = [];
  const unmapped: string[] = [];
  if (!errors) return { fields, unmapped };

  for (const [path, value] of Object.entries(errors)) {
    const message = firstMessage(value);
    if (!message) continue;
    if (path === "name") fields.push({ path: "name", message });
    else if (path === "fields" || path.startsWith("fields.")) {
      fields.push({ path: "labels", message });
    } else unmapped.push(message);
  }
  return { fields, unmapped };
};
