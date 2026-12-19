import type { ReactNode } from "react";
import type { ProductVariantFormValue } from "@/lib/product-form-schema";
import VariantImageField from "@/components/admin/VariantImageField";
import ProductFormActions from "./ProductFormActions";
import ProductSpecsSection from "./ProductSpecsSection";
import ProductVariantsSection from "./ProductVariantsSection";
import { buildProductVariantRows } from "./product-variant-rows";
import type { ProductAttribute } from "./types";
import type { ProductFormController } from "./useProductForm";

export default function ProductFormSections({
  productForm,
  attributes,
  onRemoveVariant,
  stockLabel,
  attributesLabel,
  emptyHint,
  showVariantImage = true,
  variantImageDisabled = false,
  variantImageCanUpload = true,
  getVariantImageUrl,
  submitting,
  submitLabel,
  idleIcon,
}: {
  productForm: ProductFormController;
  attributes: ProductAttribute[];
  onRemoveVariant?: (index: number) => void;
  stockLabel: string;
  attributesLabel: string;
  emptyHint: string;
  showVariantImage?: boolean;
  variantImageDisabled?: boolean;
  variantImageCanUpload?: boolean;
  getVariantImageUrl?: (
    variant: ProductVariantFormValue,
  ) => string | undefined;
  submitting: boolean;
  submitLabel: string;
  idleIcon?: ReactNode;
}) {
  const {
    form,
    specFields,
    watchedSpecs,
    addSpec,
    removeSpec,
    hasVariants,
    watchedVariants,
    variantFields,
    addVariant,
    removeVariant,
  } = productForm;
  const variantRows = buildProductVariantRows(watchedVariants, variantFields);

  return (
    <>
      <ProductSpecsSection
        form={form}
        fields={specFields}
        watchedSpecs={watchedSpecs}
        onAdd={addSpec}
        onRemove={removeSpec}
      />

      <ProductVariantsSection
        form={form}
        hasVariants={hasVariants}
        rows={variantRows}
        attributes={attributes}
        onAddVariant={addVariant}
        onRemoveVariant={onRemoveVariant ?? removeVariant}
        stockLabel={stockLabel}
        attributesLabel={attributesLabel}
        emptyHint={emptyHint}
        renderImageField={(variant, index) =>
          showVariantImage ? (
            <VariantImageField
              sku={variant.sku}
              file={variant.imageFile}
              currentUrl={getVariantImageUrl?.(variant)}
              onChange={(file) =>
                form.setValue(`variants.${index}.imageFile`, file, {
                  shouldDirty: true,
                })
              }
              disabled={variantImageDisabled}
              canUpload={variantImageCanUpload}
            />
          ) : null
        }
      />

      <ProductFormActions
        submitting={submitting}
        submitLabel={submitLabel}
        idleIcon={idleIcon}
      />
    </>
  );
}
