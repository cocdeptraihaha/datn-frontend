import type {
  UseFormSetError,
  UseFormSetFocus,
} from "react-hook-form";
import {
  buildVariantPayloads,
  mapProductApiErrors,
  mapVariantPayloadIndexes,
  specsToRecord,
  type BuildVariantPayloadOptions,
  type ProductFormValues,
  type ProductVariantPayload,
} from "@/lib/product-form-schema";

export interface ProductRequestPayload {
  name: string;
  slug: string | undefined;
  category_id: number | null;
  brand: string | undefined;
  base_price: number;
  description: string | undefined;
  specs: Record<string, string> | undefined;
  is_active: boolean;
  variants: ProductVariantPayload[];
}

export const buildProductRequestPayload = (
  values: ProductFormValues,
  options?: BuildVariantPayloadOptions,
): ProductRequestPayload => {
  const specsObject = specsToRecord(values.specs);
  const formattedVariants = buildVariantPayloads(values, options);

  return {
    name: values.name,
    slug: values.slug || undefined,
    category_id: values.category_id ? Number(values.category_id) : null,
    brand: values.brand || undefined,
    base_price: values.base_price ?? 0,
    description: values.description || undefined,
    specs: Object.keys(specsObject).length > 0 ? specsObject : undefined,
    is_active: values.is_active,
    variants: formattedVariants,
  };
};

export interface ProductApiErrorData {
  message?: string;
  errors?: Record<string, string[] | string>;
}

export const extractProductApiErrorData = (
  error: unknown,
): ProductApiErrorData | undefined =>
  (
    error as {
      response?: { data?: ProductApiErrorData };
    }
  )?.response?.data;

export const applyProductApiErrors = ({
  values,
  data,
  setError,
  setFocus,
}: {
  values: ProductFormValues;
  data: ProductApiErrorData | undefined;
  setError: UseFormSetError<ProductFormValues>;
  setFocus: UseFormSetFocus<ProductFormValues>;
}) => {
  const mapped = mapProductApiErrors(data?.errors, {
    variantIndexMap: mapVariantPayloadIndexes(values),
  });
  for (const field of mapped.fields) {
    setError(field.path as Parameters<typeof setError>[0], {
      type: "server",
      message: field.message,
    });
  }
  if (mapped.fields.length > 0) {
    setFocus(mapped.fields[0].path as Parameters<typeof setFocus>[0]);
  }
  return mapped;
};

export const productApiErrorToastMessage = (
  data: ProductApiErrorData | undefined,
  mappedFieldCount: number,
  fallback: string,
) =>
  data?.message ||
  (mappedFieldCount > 0
    ? "Vui lòng kiểm tra lại các trường được đánh dấu."
    : fallback);
