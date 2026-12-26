"use client";

import { useParams } from "next/navigation";
import Image from "next/image";
import { Loader2, Save, Star, Trash2 } from "lucide-react";
import ProductFormLayout from "@/features/admin/products/ProductFormLayout";
import ProductGeneralInfoSection from "@/features/admin/products/ProductGeneralInfoSection";
import ProductFormSections from "@/features/admin/products/ProductFormSections";
import ProductImagesField from "@/features/admin/products/ProductImagesField";
import useProductForm from "@/features/admin/products/useProductForm";
import useEditProductData from "@/features/admin/products/useEditProductData";
import useProductGallery from "@/features/admin/products/useProductGallery";
import useUpdateProductSubmit from "@/features/admin/products/useUpdateProductSubmit";
import useProductAttributes from "@/features/admin/products/useProductAttributes";
import { useMerchantEntitlements } from "@/features/admin/subscription/useMerchantEntitlements";

export default function AdminProductDetailPage() {
  const params = useParams();
  const identifier = params.identifier as string;

  const { can, tenantId, accessLoading, attributes, attributesLoaded } =
    useProductAttributes();
  const entitlements = useMerchantEntitlements();
  const mediaGate = entitlements.gate("storage_mb", "media.upload");

  const productForm = useProductForm();
  const { form } = productForm;
  const { register, handleSubmit, getValues, setValue, reset } = form;

  const {
    loading,
    productId,
    categories,
    productImages,
    setProductImages,
  } = useEditProductData({
    identifier,
    tenantId,
    reset,
  });
  const {
    imageBusy,
    imageInputRef,
    refreshImages,
    handleUploadImages,
    setMainImage,
    removeProductImage,
  } = useProductGallery({
    productId,
    productImages,
    setProductImages,
    getProductName: () => getValues("name"),
  });
  const { submitting, onSubmit } = useUpdateProductSubmit({
    form,
    productId,
    categories,
    productImages,
    refreshImages,
    attributesLoaded,
  });

  const handleRemoveVariant = (index: number) => {
    const variant = getValues(`variants.${index}`);
    if (variant?.id) {
      setValue(`variants.${index}.isDeleted`, true, {
        shouldDirty: true,
        shouldValidate: true,
      });
    } else {
      productForm.removeVariant(index);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--app-accent-foreground)]" />
      </div>
    );
  }

  return (
    <ProductFormLayout
      title="Chỉnh sửa sản phẩm"
      description="Cập nhật thông tin, thông số kỹ thuật và các biến thể SKU."
      onSubmit={handleSubmit(onSubmit)}
    >
      <ProductGeneralInfoSection
        form={form}
        categories={categories}
        mode="update"
        imagesField={
          <ProductImagesField
            inputRef={imageInputRef}
            busy={imageBusy}
            disabled={mediaGate.blocked}
            onFilesChange={(event) => handleUploadImages(event.target.files)}
            hint={`JPEG/PNG/WebP, tối đa 10 MB mỗi ảnh. Di chuột lên ảnh để đặt ảnh chính hoặc xóa.${mediaGate.reason ? ` ${mediaGate.reason}` : ""}`}
          >
            {productImages
              .filter((image) => image.variant_id == null)
              .map((image) => (
                <div
                  key={image.id}
                  className="relative h-24 w-24 overflow-hidden rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)] group"
                >
                  <Image
                    src={image.url}
                    alt="Ảnh sản phẩm"
                    fill
                    sizes="96px"
                    className="object-cover"
                  />
                  {image.is_thumbnail ? (
                    <span className="absolute bottom-1 left-1 rounded bg-[var(--app-primary)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--app-primary-foreground)]">
                      Ảnh chính
                    </span>
                  ) : null}
                  <div className="absolute inset-0 hidden items-center justify-center gap-1 bg-[var(--app-overlay)] group-hover:flex">
                    {!image.is_thumbnail ? (
                      <button
                        type="button"
                        onClick={() => setMainImage(image.id)}
                        disabled={imageBusy}
                        className="rounded-md bg-[var(--app-card)] p-1.5 text-[var(--app-card-foreground)] shadow-sm hover:text-[var(--app-accent-foreground)] disabled:opacity-50"
                        title="Đặt làm ảnh chính"
                      >
                        <Star className="h-3.5 w-3.5" />
                      </button>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => removeProductImage(image.id)}
                      disabled={imageBusy}
                      className="rounded-md bg-[var(--app-card)] p-1.5 text-[var(--app-card-foreground)] shadow-sm hover:text-[var(--app-danger)] disabled:opacity-50"
                      title="Xóa ảnh"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
          </ProductImagesField>
        }
        footer={
          <div className="sm:col-span-2">
            <label
              htmlFor="product-active"
              className="flex items-center gap-2 cursor-pointer text-sm font-medium text-[var(--app-card-foreground)]"
            >
              <input
                id="product-active"
                type="checkbox"
                {...register("is_active")}
                className="rounded border-[var(--app-input)] text-[var(--app-accent-foreground)] focus:ring-[var(--app-focus)]"
              />
              Sản phẩm đang kích hoạt (Hiển thị trên store)
            </label>
          </div>
        }
      />

      <ProductFormSections
        productForm={productForm}
        attributes={attributes}
        onRemoveVariant={handleRemoveVariant}
        stockLabel="Tồn kho"
        attributesLabel="Thuộc tính:"
        emptyHint="Sản phẩm đơn giản sẽ tự động tạo/cập nhật một biến thể chuẩn theo giá cơ bản."
        getVariantImageUrl={(variant) =>
          typeof variant.id === "number"
            ? productImages.find((image) => image.variant_id === variant.id)
                ?.url
            : undefined
        }
        variantImageDisabled={
          submitting || accessLoading || !can("products.update")
        }
        variantImageCanUpload={can("media.upload") && !mediaGate.blocked}
        submitting={submitting}
        submitLabel="Lưu thay đổi"
        idleIcon={<Save className="h-4 w-4" />}
      />
    </ProductFormLayout>
  );
}
