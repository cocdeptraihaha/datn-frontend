"use client";

import type { ReactNode } from "react";
import type {
  FieldErrors,
  UseFormRegister,
  UseFormSetValue,
} from "react-hook-form";
import { Trash2 } from "lucide-react";
import FormInput from "@/components/form/FormInput";
import {
  nullableNumberInput,
  type ProductFormValues,
  type ProductVariantFormValue,
} from "@/lib/product-form-schema";
import type { ProductAttribute } from "./types";

export default function ProductVariantRow({
  index,
  displayIndex,
  variant,
  register,
  setValue,
  errors,
  attributes,
  onRemove,
  stockLabel,
  attributesLabel,
  imageField,
}: {
  index: number;
  displayIndex: number;
  variant: ProductVariantFormValue;
  register: UseFormRegister<ProductFormValues>;
  setValue: UseFormSetValue<ProductFormValues>;
  errors: FieldErrors<ProductFormValues>;
  attributes: ProductAttribute[];
  onRemove: (index: number) => void;
  stockLabel: string;
  attributesLabel: string;
  imageField: ReactNode;
}) {
  const variantErrors = errors.variants?.[index];

  return (
    <>
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase text-[var(--app-card-foreground)]">
          Biến thể #{displayIndex + 1}
        </span>
        <button
          type="button"
          aria-label={`Xóa biến thể ${displayIndex + 1}`}
          onClick={() => onRemove(index)}
          className="text-[var(--app-muted-foreground)] hover:text-[var(--app-danger)]"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>

      {imageField}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <FormInput
          id={`variant-${index}-sku`}
          label="Mã SKU"
          type="text"
          required
          inputVariant="compact"
          inputClassName="font-mono"
          registration={register(`variants.${index}.sku`)}
          error={variantErrors?.sku?.message}
        />
        <FormInput
          id={`variant-${index}-price`}
          label="Giá bán (VND)"
          type="number"
          min={0}
          required
          inputVariant="compact"
          registration={register(`variants.${index}.price`, {
            setValueAs: nullableNumberInput,
          })}
          error={variantErrors?.price?.message}
        />
        <FormInput
          id={`variant-${index}-stock`}
          label={stockLabel}
          type="number"
          min={0}
          inputVariant="compact"
          registration={register(`variants.${index}.stock_quantity`, {
            setValueAs: nullableNumberInput,
          })}
          error={variantErrors?.stock_quantity?.message}
        />
      </div>

      {attributes.length > 0 && (
        <div>
          <label className="block text-[11px] font-medium text-[var(--app-muted-foreground)] mb-1">
            {attributesLabel}
          </label>
          <div className="flex flex-wrap gap-2">
            {attributes.map((attr) => {
              const selectedVal = variant.attribute_value_ids.find((id) =>
                attr.values.some((v) => v.id === id),
              );

              return (
                <div key={attr.id} className="flex items-center gap-1">
                  <span className="text-xs text-[var(--app-muted-foreground)] font-medium">
                    {attr.name}:
                  </span>
                  <select
                    aria-label={`${attr.name} cho biến thể ${displayIndex + 1}`}
                    value={selectedVal || ""}
                    className="text-xs border border-[var(--app-input)] rounded px-2 py-1 bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)]"
                    onChange={(e) => {
                      const valId = Number(e.target.value);
                      const current = variant.attribute_value_ids.filter(
                        (id) => !attr.values.some((v) => v.id === id),
                      );

                      setValue(
                        `variants.${index}.attribute_value_ids`,
                        valId ? [...current, valId] : current,
                        { shouldDirty: true, shouldValidate: true },
                      );
                    }}
                  >
                    <option value="">-- Chọn --</option>
                    {attr.values.map((val) => (
                      <option key={val.id} value={val.id}>
                        {val.value}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </>
  );
}
