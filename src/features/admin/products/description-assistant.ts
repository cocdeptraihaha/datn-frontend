import { unwrapData } from "@/lib/apiEnvelope";
import type {
  ProductFormValues,
  ProductSpecFormValue,
  ProductVariantFormValue,
} from "@/lib/product-form-schema";
import type { ProductCategory } from "./types";

export const DESCRIPTION_AI_STYLE_VALUES = [
  "professional",
  "friendly",
  "concise",
] as const;
export type DescriptionAiStyle = (typeof DESCRIPTION_AI_STYLE_VALUES)[number];

export const DESCRIPTION_AI_LENGTH_VALUES = ["short", "medium", "long"] as const;
export type DescriptionAiLength = (typeof DESCRIPTION_AI_LENGTH_VALUES)[number];

export type DescriptionAssistantMode = "create" | "update";

export const DESCRIPTION_AI_LIMITS = {
  name: 255,
  context: 1000,
  description: 5000,
  instructions: 500,
} as const;

export const DESCRIPTION_AI_STYLE_OPTIONS: ReadonlyArray<{
  value: DescriptionAiStyle;
  label: string;
}> = [
  { value: "professional", label: "Chuyên nghiệp" },
  { value: "friendly", label: "Thân thiện" },
  { value: "concise", label: "Súc tích" },
];

export const DESCRIPTION_AI_LENGTH_OPTIONS: ReadonlyArray<{
  value: DescriptionAiLength;
  label: string;
}> = [
  { value: "short", label: "Ngắn" },
  { value: "medium", label: "Trung bình" },
  { value: "long", label: "Dài" },
];

export type DescriptionAssistantPayload = {
  mode: DescriptionAssistantMode;
  name: string;
  brand?: string;
  category?: string;
  specs?: string;
  variants?: string;
  description?: string;
  style: DescriptionAiStyle;
  length: DescriptionAiLength;
  instructions?: string;
};

export type DescriptionAiSettingsLike = {
  configured: boolean;
  settings: {
    merchant: boolean;
    descriptions: boolean;
  };
  capabilities: readonly string[];
};

const clampText = (value: unknown, max: number): string => {
  if (typeof value !== "string") return "";
  const trimmed = value.trim();
  if (trimmed.length <= max) return trimmed;
  return trimmed.slice(0, max).trimEnd();
};

export const formatProductSpecsContext = (
  specs: readonly ProductSpecFormValue[],
): string => {
  const lines = specs
    .map((row) => ({
      key: typeof row?.key === "string" ? row.key.trim() : "",
      value: typeof row?.value === "string" ? row.value.trim() : "",
    }))
    .filter((row) => row.key.length > 0 && row.value.length > 0)
    .map((row) => `${row.key}: ${row.value}`);
  return clampText(lines.join("\n"), DESCRIPTION_AI_LIMITS.context);
};

export const formatProductVariantsContext = (
  variants: readonly ProductVariantFormValue[],
): string => {
  const lines = variants
    .filter((variant) => variant && !variant.isDeleted)
    .map((variant) => {
      const parts = [`SKU ${typeof variant.sku === "string" ? variant.sku.trim() || "(chưa có)" : "(chưa có)"}`];
      if (typeof variant.price === "number" && Number.isFinite(variant.price)) {
        parts.push(`Giá ${variant.price}`);
      }
      if (
        typeof variant.compare_at_price === "number" &&
        Number.isFinite(variant.compare_at_price)
      ) {
        parts.push(`Giá so sánh ${variant.compare_at_price}`);
      }
      if (
        typeof variant.stock_quantity === "number" &&
        Number.isFinite(variant.stock_quantity)
      ) {
        parts.push(`Tồn kho ${variant.stock_quantity}`);
      }
      return `- ${parts.join(" | ")}`;
    });
  return clampText(lines.join("\n"), DESCRIPTION_AI_LIMITS.context);
};

export const buildDescriptionAssistantPayload = ({
  values,
  categories,
  mode,
  style,
  length,
  instructions,
}: {
  values: ProductFormValues;
  categories: readonly ProductCategory[];
  mode: DescriptionAssistantMode;
  style: DescriptionAiStyle;
  length: DescriptionAiLength;
  instructions?: string;
}): DescriptionAssistantPayload => {
  const payload: DescriptionAssistantPayload = {
    mode,
    name: clampText(values.name, DESCRIPTION_AI_LIMITS.name),
    style,
    length,
  };

  const brand = clampText(values.brand, DESCRIPTION_AI_LIMITS.context);
  if (brand) payload.brand = brand;

  const categoryId = typeof values.category_id === "string" ? values.category_id : "";
  const category = clampText(
    categories.find((item) => String(item.id) === categoryId)?.name,
    DESCRIPTION_AI_LIMITS.context,
  );
  if (category) payload.category = category;

  const specs = formatProductSpecsContext(values.specs ?? []);
  if (specs) payload.specs = specs;

  const variants = formatProductVariantsContext(values.variants ?? []);
  if (variants) payload.variants = variants;

  const description = clampText(values.description, DESCRIPTION_AI_LIMITS.description);
  if (description) payload.description = description;

  const extraInstructions = clampText(instructions, DESCRIPTION_AI_LIMITS.instructions);
  if (extraInstructions) payload.instructions = extraInstructions;

  return payload;
};

export const validateDescriptionAssistantInput = ({
  name,
  instructions,
}: {
  name: string;
  instructions: string;
}): string | null => {
  const trimmedName = name.trim();
  if (!trimmedName) return "Vui lòng nhập tên sản phẩm trước khi viết mô tả.";
  if (trimmedName.length > DESCRIPTION_AI_LIMITS.name) {
    return `Tên sản phẩm tối đa ${DESCRIPTION_AI_LIMITS.name} ký tự.`;
  }
  if (instructions.trim().length > DESCRIPTION_AI_LIMITS.instructions) {
    return `Yêu cầu thêm tối đa ${DESCRIPTION_AI_LIMITS.instructions} ký tự.`;
  }
  return null;
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export const parseDescriptionAssistantResponse = (payload: unknown): string | null => {
  const data = unwrapData<unknown>(payload);
  if (!isRecord(data) || typeof data.description !== "string") return null;
  const description = data.description.replace(/\r\n?/g, "\n").trim();
  return description.length > 0 ? description : null;
};

export const isDescriptionAssistantEnabled = (
  settings: DescriptionAiSettingsLike | null | undefined,
  hasProductPermission: boolean,
): boolean => {
  if (!settings || !hasProductPermission) return false;
  if (!settings.configured) return false;
  if (!settings.settings.merchant || !settings.settings.descriptions) return false;
  return settings.capabilities.includes("descriptions");
};

const readErrorStatus = (error: unknown): number | null => {
  if (!isRecord(error)) return null;
  const response = error.response;
  if (!isRecord(response)) return null;
  return typeof response.status === "number" ? response.status : null;
};

const readErrorData = (error: unknown): unknown => {
  if (!isRecord(error)) return null;
  const response = error.response;
  return isRecord(response) ? response.data : null;
};

const readServerValidationMessage = (data: unknown): string | null => {
  if (!isRecord(data)) return null;
  if (isRecord(data.errors)) {
    for (const value of Object.values(data.errors)) {
      if (Array.isArray(value)) {
        const firstString = value.find(
          (entry): entry is string => typeof entry === "string" && entry.trim().length > 0,
        );
        if (firstString) return firstString.trim();
      } else if (typeof value === "string" && value.trim()) {
        return value.trim();
      }
    }
  }
  if (typeof data.message === "string" && data.message.trim()) return data.message.trim();
  return null;
};

export const describeDescriptionAssistantError = (error: unknown): string => {
  const status = readErrorStatus(error);

  if (status === 403) {
    return "Bạn không có quyền sử dụng tính năng viết mô tả bằng AI.";
  }
  if (status === 422) {
    return (
      readServerValidationMessage(readErrorData(error)) ||
      "Nội dung không hợp lệ. Vui lòng kiểm tra lại."
    );
  }
  if (status === 429) {
    return "Bạn đã gửi quá nhiều yêu cầu. Vui lòng thử lại sau ít phút.";
  }
  if (status === 503) {
    return "Trợ lý AI chưa được cấu hình hoặc tạm thời không khả dụng. Vui lòng thử lại sau.";
  }
  if (status === 401) {
    return "Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.";
  }
  return "Không thể kết nối tới trợ lý AI. Vui lòng thử lại.";
};
