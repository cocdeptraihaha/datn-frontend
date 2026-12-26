"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import api from "@/lib/api";
import { compressImageForUpload } from "@/lib/image-compression";
import {
  matchesAdminProduct,
  type AdminProductRow,
} from "@/lib/admin-products";
import {
  insertAdminRow,
  temporaryAdminId,
  useAdminListMutation,
} from "@/lib/admin-list-mutations";
import { unwrapEntity } from "@/lib/apiEnvelope";
import { useAdminInvalidate } from "@/features/admin/queries";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { useMerchantEntitlements } from "@/features/admin/subscription/useMerchantEntitlements";
import { persistVariantImages } from "@/components/admin/VariantImageField";
import type {
  ProductFormValues,
  ProductVariantPayload,
} from "@/lib/product-form-schema";
import {
  applyProductApiErrors,
  buildProductRequestPayload,
  extractProductApiErrorData,
  productApiErrorToastMessage,
} from "./product-submit";
import type { ProductCategory } from "./types";
import type { NewProductImage } from "./useNewProductImages";

export default function useCreateProductSubmit({
  form,
  categories,
  images,
}: {
  form: UseFormReturn<ProductFormValues>;
  categories: ProductCategory[];
  images: NewProductImage[];
}) {
  const router = useRouter();
  const mutateProduct = useAdminListMutation<AdminProductRow>("products", true);
  const invalidateAdmin = useAdminInvalidate();
  const { can, tenantId } = useAdminAccess();
  const entitlements = useMerchantEntitlements();
  const productGate = entitlements.gate("products", "products.create");
  const mediaGate = entitlements.gate("storage_mb", "media.upload");
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (values: ProductFormValues) => {
    if (submitting) return;
    if (productGate.blocked) { toast.error(productGate.reason ?? "Không thể tạo sản phẩm."); return; }
    setSubmitting(true);

    try {
      const payload = buildProductRequestPayload(values);
      const formattedVariants = payload.variants;

      const id = temporaryAdminId();
      const draft: AdminProductRow = {
        ...payload,
        id,
        slug: payload.slug ?? "",
        brand: payload.brand ?? null,
        category: categories.find(
          (category) => category.id === payload.category_id,
        ),
        variants: formattedVariants.map(
          (variant: ProductVariantPayload, index: number) => ({
            ...variant,
            id: -index - 1,
          }),
        ),
      };

      const saved = await mutateProduct(
        id,
        insertAdminRow(draft, matchesAdminProduct),
        async () => {
          const response = await api.post("/admin/products", payload, {
            headers: { "X-Tenant-Id": tenantId },
          });
          return unwrapEntity<AdminProductRow>(response.data);
        },
        (product) =>
          product ? insertAdminRow(product, matchesAdminProduct) : undefined,
      );
      const productId = saved?.id;

      if (images.length > 0 && mediaGate.blocked) toast.warning(mediaGate.reason ?? "Không thể lưu ảnh mới.");
      if (images.length > 0 && productId && !mediaGate.blocked) {
        try {
          for (const [index, image] of images.entries()) {
            const upload = await compressImageForUpload(image.file);
            const mediaData = new FormData();
            mediaData.append("file", upload);
            mediaData.append("alt_text", values.name || image.file.name);
            const mediaRes = await api.post("/admin/media", mediaData, {
              headers: {
                "Content-Type": "multipart/form-data",
                "X-Tenant-Id": tenantId,
              },
            });
            const mediaId = unwrapEntity<{ id: number }>(mediaRes.data)?.id;

            if (!mediaId) throw new Error("Media upload failed");
            await api.post(
              `/admin/products/${productId}/images`,
              {
                media_id: mediaId,
                is_thumbnail: index === 0,
                sort_order: index,
              },
              { headers: { "X-Tenant-Id": tenantId } },
            );
          }
        } catch {
          toast.warning(
            "Đã tạo sản phẩm nhưng không tải đủ ảnh. Thêm ảnh lại trong trang sửa sản phẩm.",
          );
        } finally {
          invalidateAdmin("products", true);
        }
      }

      const variantDrafts = values.hasVariants
        ? values.variants
            .filter((variant) => variant.imageFile)
            .map((variant) => ({
              sku: variant.sku.trim(),
              file: variant.imageFile as File,
            }))
        : [];

      if (variantDrafts.length > 0) {
        if (
          !productId ||
          !tenantId ||
          !can("products.update") ||
          !can("media.upload") || mediaGate.blocked
        ) {
          toast.warning("Đã tạo sản phẩm nhưng chưa thể lưu ảnh biến thể.");
        } else {
          let failedSkus: string[] = [];
          try {
            failedSkus = await persistVariantImages({
              productId,
              savedVariants: saved?.variants,
              drafts: variantDrafts,
              altText: values.name,
              tenantId,
            });
          } catch {
            failedSkus = variantDrafts.map((draft) => draft.sku);
          } finally {
            invalidateAdmin("products", true);
          }

          if (failedSkus.length > 0) {
            toast.warning(
              `Đã tạo sản phẩm nhưng ảnh biến thể chưa lưu: ${failedSkus.join(", ")}. Thêm ảnh trong trang sửa sản phẩm.`,
            );
            router.replace(`/admin/products/${productId}`);
            return;
          }
        }
      }

      toast.success("Tạo sản phẩm thành công!");
      router.push("/admin/products");
    } catch (err: unknown) {
      const data = extractProductApiErrorData(err);
      const mapped = applyProductApiErrors({
        values,
        data,
        setError: form.setError,
        setFocus: form.setFocus,
      });

      toast.error(
        productApiErrorToastMessage(
          data,
          mapped.fields.length,
          "Không thể tạo sản phẩm",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return { submitting, onSubmit };
}
