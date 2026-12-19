"use client";

import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";
import { Layers, Plus } from "lucide-react";
import FormCheckbox from "@/components/form/FormCheckbox";
import type {
  ProductFormValues,
  ProductVariantFormValue,
} from "@/lib/product-form-schema";
import ProductFormSection from "./ProductFormSection";
import ProductVariantRow from "./ProductVariantRow";
import type { ProductAttribute } from "./types";

export interface ProductVariantListRow {
  key: React.Key;
  index: number;
  displayIndex: number;
  variant: ProductVariantFormValue;
}

export default function ProductVariantsSection({
  form,
  hasVariants,
  rows,
  attributes,
  onAddVariant,
  onRemoveVariant,
  stockLabel,
  attributesLabel,
  emptyHint,
  renderImageField,
}: {
  form: UseFormReturn<ProductFormValues>;
  hasVariants: boolean;
  rows: ProductVariantListRow[];
  attributes: ProductAttribute[];
  onAddVariant: () => void;
  onRemoveVariant: (index: number) => void;
  stockLabel: string;
  attributesLabel: string;
  emptyHint: string;
  renderImageField: (
    variant: ProductVariantFormValue,
    index: number,
  ) => ReactNode;
}) {
  const {
    register,
    setValue,
    formState: { errors },
  } = form;

  return (
    <ProductFormSection
      icon={<Layers className="h-5 w-5 text-[var(--app-accent-foreground)]" />}
      title="Biến thể sản phẩm (SKU Variants)"
      action={
        <FormCheckbox
          id="product-has-variants"
          registration={register("hasVariants")}
          label="Sản phẩm có nhiều phiên bản (Size, Màu, Dung lượng)"
        />
      }
    >
      {hasVariants ? (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <span className="text-xs text-[var(--app-muted-foreground)]">
              Tạo danh sách các SKU cụ thể kèm giá và tồn kho:
            </span>
            <button
              type="button"
              onClick={onAddVariant}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold bg-[var(--app-accent)] text-[var(--app-accent-foreground)] rounded-md hover:brightness-95"
            >
              <Plus className="h-3.5 w-3.5" /> Thêm biến thể SKU
            </button>
          </div>

          {rows.map((row) => (
            <div
              key={row.key}
              className="p-4 bg-[var(--app-muted)] rounded-lg border border-[var(--app-border)] space-y-3"
            >
              <ProductVariantRow
                index={row.index}
                displayIndex={row.displayIndex}
                variant={row.variant}
                register={register}
                setValue={setValue}
                errors={errors}
                attributes={attributes}
                onRemove={onRemoveVariant}
                stockLabel={stockLabel}
                attributesLabel={attributesLabel}
                imageField={renderImageField(row.variant, row.index)}
              />
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs text-[var(--app-muted-foreground)]">
          {emptyHint}
        </p>
      )}
    </ProductFormSection>
  );
}
