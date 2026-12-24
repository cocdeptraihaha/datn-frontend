"use client";

import type { ReactNode } from "react";
import type { UseFormReturn } from "react-hook-form";
import { Package } from "lucide-react";
import FormInput from "@/components/form/FormInput";
import FormSelect from "@/components/form/FormSelect";
import FormTextarea from "@/components/form/FormTextarea";
import {
  nullableNumberInput,
  type ProductFormValues,
} from "@/lib/product-form-schema";
import ProductDescriptionAssistant from "./ProductDescriptionAssistant";
import ProductFormSection from "./ProductFormSection";
import type { DescriptionAssistantMode } from "./description-assistant";
import type { ProductCategory } from "./types";

export default function ProductGeneralInfoSection({
  form,
  categories,
  imagesField,
  footer,
  mode,
}: {
  form: UseFormReturn<ProductFormValues>;
  categories: ProductCategory[];
  imagesField: ReactNode;
  footer?: ReactNode;
  mode: DescriptionAssistantMode;
}) {
  const {
    register,
    formState: { errors },
  } = form;

  return (
    <ProductFormSection
      icon={
        <Package className="h-5 w-5 text-[var(--app-accent-foreground)]" />
      }
      title="Thông tin chung"
    >
      {imagesField}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <FormInput
          id="product-name"
          label="Tên sản phẩm"
          type="text"
          required
          placeholder="Ví dụ: Áo Phông Nam Cotton Cao Cấp"
          registration={register("name")}
          error={errors.name?.message}
          fieldClassName="sm:col-span-2"
        />

        <FormSelect
          id="product-category"
          label="Danh mục"
          registration={register("category_id")}
          error={errors.category_id?.message}
        >
          <option value="">Chọn danh mục...</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </FormSelect>

        <FormInput
          id="product-brand"
          label="Thương hiệu (Brand)"
          type="text"
          placeholder="Ví dụ: Coolmate, Apple, Asus..."
          registration={register("brand")}
          error={errors.brand?.message}
        />

        <FormInput
          id="product-base-price"
          label="Giá niêm yết cơ bản (VND)"
          type="number"
          min={0}
          required
          placeholder="250000"
          registration={register("base_price", {
            setValueAs: nullableNumberInput,
          })}
          error={errors.base_price?.message}
          inputClassName="font-semibold"
        />

        <FormInput
          id="product-slug"
          label="Đường dẫn (Slug)"
          type="text"
          placeholder="Tự sinh nếu để trống"
          registration={register("slug")}
          error={errors.slug?.message}
        />

        <div className="sm:col-span-2 space-y-2">
          <FormTextarea
            id="product-description"
            label="Mô tả chi tiết"
            rows={3}
            placeholder="Thông tin giới thiệu, hướng dẫn sử dụng, đặc điểm nổi bật..."
            registration={register("description")}
            error={errors.description?.message}
            textareaVariant="adminField"
          />
          <ProductDescriptionAssistant form={form} categories={categories} mode={mode} />
        </div>

        {footer}
      </div>
    </ProductFormSection>
  );
}
