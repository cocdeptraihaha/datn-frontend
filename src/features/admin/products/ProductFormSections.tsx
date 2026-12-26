import type { ReactNode } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import type { ProductVariantFormValue } from "@/lib/product-form-schema";
import VariantImageField from "@/components/admin/VariantImageField";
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
  submitDisabled = false,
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
  submitDisabled?: boolean;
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

      <div className="flex justify-end gap-3">
        <Link
          href="/admin/products"
          className="px-5 py-2.5 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] rounded-lg transition-colors"
        >
          Hủy bỏ
        </Link>
        <button
          type="submit"
          disabled={submitting || submitDisabled}
          className="px-6 py-2.5 text-sm font-medium text-[var(--app-primary-foreground)] bg-[var(--app-primary)] hover:bg-[var(--app-primary-hover)] rounded-lg transition-colors flex items-center gap-2 disabled:opacity-50 shadow-sm"
        >
          {submitting ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            idleIcon
          )}
          {submitLabel}
        </button>
      </div>
    </>
  );
}
