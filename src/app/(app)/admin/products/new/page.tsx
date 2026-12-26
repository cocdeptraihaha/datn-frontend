"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { toast } from "sonner";
import { adminRows } from "@/lib/query-results";
import { useAdminListQuery } from "@/features/admin/queries";
import ProductFormLayout from "@/features/admin/products/ProductFormLayout";
import ProductGeneralInfoSection from "@/features/admin/products/ProductGeneralInfoSection";
import ProductFormSections from "@/features/admin/products/ProductFormSections";
import ProductImagesField, {
  MAX_PRODUCT_IMAGES,
} from "@/features/admin/products/ProductImagesField";
import useProductForm from "@/features/admin/products/useProductForm";
import useNewProductImages from "@/features/admin/products/useNewProductImages";
import useCreateProductSubmit from "@/features/admin/products/useCreateProductSubmit";
import useProductAttributes from "@/features/admin/products/useProductAttributes";
import { useMerchantEntitlements } from "@/features/admin/subscription/useMerchantEntitlements";
import { QuotaNotice } from "@/features/admin/subscription/MerchantEntitlementSummary";
import type { ProductCategory } from "@/features/admin/products/types";

export default function AdminNewProductPage() {
  const { can, tenantId, attributesQuery, attributes } = useProductAttributes();
  const entitlements = useMerchantEntitlements();
  const productGate = entitlements.gate("products", "products.create");
  const mediaGate = entitlements.gate("storage_mb", "media.upload");
  const categoriesQuery = useAdminListQuery("categories");
  const categories = adminRows<ProductCategory>(categoriesQuery.data);

  const productForm = useProductForm();
  const { form } = productForm;
  const { handleSubmit } = form;
  const { images, handleImageChange, removeImage } = useNewProductImages();
  const { submitting, onSubmit } = useCreateProductSubmit({
    form,
    categories,
    images,
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (categoriesQuery.isError || attributesQuery.isError) {
      toast.error("Không thể tải danh mục và thuộc tính");
    }
  }, [categoriesQuery.isError, attributesQuery.isError]);

  return (
    <ProductFormLayout
      title="Thêm sản phẩm mới"
      description="Khai báo thông tin, thông số kỹ thuật và các biến thể SKU."
      onSubmit={(event) => { if (productGate.blocked) { event.preventDefault(); return; } void handleSubmit(onSubmit)(event); }}
    >
      <QuotaNotice read={entitlements} resource="products" gate={productGate} />
      <ProductGeneralInfoSection
        form={form}
        categories={categories}
        mode="create"
        imagesField={
          <ProductImagesField
            inputRef={fileInputRef}
            canAdd={images.length < MAX_PRODUCT_IMAGES}
            disabled={mediaGate.blocked}
            onFilesChange={handleImageChange}
            hint={`JPEG/PNG/WebP, tối đa 10 MB mỗi ảnh, tối đa ${MAX_PRODUCT_IMAGES} ảnh. Ảnh đầu tiên là ảnh chính.${mediaGate.reason ? ` ${mediaGate.reason}` : ""}`}
          >
            {images.map((image, index) => (
              <div
                key={image.preview}
                className="relative h-24 w-24 overflow-hidden rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)] group"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={image.preview}
                  alt={`Ảnh ${index + 1}`}
                  className="h-full w-full object-cover"
                />
                {index === 0 ? (
                  <span className="absolute bottom-1 left-1 rounded bg-[var(--app-primary)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--app-primary-foreground)]">
                    Ảnh chính
                  </span>
                ) : null}
                <button
                  type="button"
                  onClick={() => removeImage(index)}
                  className="absolute top-1 right-1 rounded-md bg-[var(--app-card)] p-1 text-[var(--app-muted-foreground)] shadow-sm hover:text-[var(--app-danger)]"
                  title="Bỏ ảnh"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </ProductImagesField>
        }
      />

      <ProductFormSections
        productForm={productForm}
        attributes={attributes}
        stockLabel="Tồn kho ban đầu"
        attributesLabel="Chọn giá trị thuộc tính tương ứng:"
        emptyHint="Sản phẩm đơn giản sẽ tự động tạo một biến thể chuẩn theo giá cơ bản."
        showVariantImage={
          Boolean(tenantId) && can("products.update") && can("media.upload")
        }
        variantImageDisabled={submitting}
        variantImageCanUpload={!mediaGate.blocked}
        submitting={submitting}
        submitDisabled={productGate.blocked}
        submitLabel="Lưu sản phẩm"
      />
    </ProductFormLayout>
  );
}
