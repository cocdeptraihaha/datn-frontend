"use client";

import type { FieldArrayWithId, UseFormReturn } from "react-hook-form";
import { Plus, Sparkles, Trash2 } from "lucide-react";
import ProductSpecTemplateControls from "@/components/admin/ProductSpecTemplateControls";
import type {
  ProductFormValues,
  ProductSpecFormValue,
} from "@/lib/product-form-schema";
import ProductFormSection from "./ProductFormSection";

export default function ProductSpecsSection({
  form,
  fields,
  watchedSpecs,
  onAdd,
  onRemove,
}: {
  form: UseFormReturn<ProductFormValues>;
  fields: FieldArrayWithId<ProductFormValues, "specs", "id">[];
  watchedSpecs: ProductSpecFormValue[];
  onAdd: () => void;
  onRemove: (index: number) => void;
}) {
  const { register, getValues, setValue } = form;

  return (
    <ProductFormSection
      icon={
        <Sparkles className="h-5 w-5 text-[var(--app-accent-foreground)]" />
      }
      title="Thông số sản phẩm"
      action={
        <button
          type="button"
          onClick={onAdd}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--app-accent-foreground)] hover:text-[var(--app-accent-foreground)]"
        >
          <Plus className="h-3.5 w-3.5" /> Thêm thông số
        </button>
      }
    >
      <ProductSpecTemplateControls
        specs={watchedSpecs}
        setSpecs={(update) => {
          const current = getValues("specs");
          const next = typeof update === "function" ? update(current) : update;
          setValue("specs", next, {
            shouldDirty: true,
            shouldValidate: true,
          });
        }}
      >
        <div className="space-y-3">
          {fields.map((field, idx) => (
            <div key={field.id} className="flex items-center gap-3">
              <input
                type="text"
                aria-label={`Mã thông số ${idx + 1}`}
                placeholder="Mã thuộc tính (VD: material, cpu, origin)"
                {...register(`specs.${idx}.key`)}
                className="w-1/3 px-3 py-1.5 text-xs border border-[var(--app-input)] rounded-lg bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)]"
              />
              <input
                type="text"
                aria-label={`Giá trị thông số ${idx + 1}`}
                placeholder="Giá trị (VD: 100% Cotton, Intel i7, Việt Nam)"
                {...register(`specs.${idx}.value`)}
                className="flex-1 px-3 py-1.5 text-xs border border-[var(--app-input)] rounded-lg bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)]"
              />
              <button
                type="button"
                aria-label={`Xóa thông số ${idx + 1}`}
                onClick={() => onRemove(idx)}
                className="p-1.5 text-[var(--app-muted-foreground)] hover:text-[var(--app-danger)]"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      </ProductSpecTemplateControls>
    </ProductFormSection>
  );
}
