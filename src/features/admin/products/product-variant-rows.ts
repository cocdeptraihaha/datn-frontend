import type { ProductVariantFormValue } from "@/lib/product-form-schema";
import type { ProductVariantListRow } from "./ProductVariantsSection";

export const buildProductVariantRows = (
  watchedVariants: ProductVariantFormValue[],
  variantFields: Array<{ id?: string }>,
): ProductVariantListRow[] =>
  watchedVariants
    .map((variant, index) => ({ variant, index }))
    .filter(({ variant }) => !variant.isDeleted)
    .map(({ variant, index }, displayIndex) => ({
      key: variant.id ?? variantFields[index]?.id ?? `temp-${index}`,
      index,
      displayIndex,
      variant,
    }));
