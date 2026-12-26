"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import api from "@/lib/api";
import {
  matchesAdminProduct,
  type AdminProductRow,
} from "@/lib/admin-products";
import {
  updateAdminRow,
  useAdminListMutation,
} from "@/lib/admin-list-mutations";
import { unwrapEntity } from "@/lib/apiEnvelope";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import { useRefreshMerchantEntitlements, useMerchantEntitlements } from "@/features/admin/subscription/useMerchantEntitlements";
import { persistVariantImages } from "@/components/admin/VariantImageField";
import type { VariantImageDraft } from "@/components/admin/variant-images";
import type { ProductFormValues } from "@/lib/product-form-schema";
import {
  applyProductApiErrors,
  buildProductRequestPayload,
  extractProductApiErrorData,
  productApiErrorToastMessage,
} from "./product-submit";
import type { ProductCategory, ProductGalleryImage } from "./types";

export default function useUpdateProductSubmit({
  form,
  productId,
  categories,
  productImages,
  refreshImages,
  attributesLoaded,
}: {
  form: UseFormReturn<ProductFormValues>;
  productId: number;
  categories: ProductCategory[];
  productImages: ProductGalleryImage[];
  refreshImages: (id: number) => Promise<void>;
  attributesLoaded: boolean;
}) {
  const router = useRouter();
  const mutateProduct = useAdminListMutation<AdminProductRow>("products", true);
  const { can, tenantId } = useAdminAccess();
  const entitlements = useMerchantEntitlements();
  const storageGate = entitlements.gate("storage_mb", "media.upload");
  const refreshQuota = useRefreshMerchantEntitlements();
  const [submitting, setSubmitting] = useState(false);

  const onSubmit = async (values: ProductFormValues) => {
    if (submitting) return;
    setSubmitting(true);

    try {
      const payload = buildProductRequestPayload(values, {
        mode: "update",
        attributesLoaded,
      });
      const formattedVariants = payload.variants;

      const id = productId;
      const preview = updateAdminRow<AdminProductRow>(
        id,
        (product) => ({
          ...product,
          name: payload.name,
          slug: payload.slug ?? product.slug,
          brand: payload.brand ?? product.brand,
          base_price: payload.base_price,
          is_active: payload.is_active,
          category_id: payload.category_id,
          category:
            categories.find(
              (category) => category.id === payload.category_id,
            ) ?? null,
          variants: formattedVariants.map((variant, index) => ({
            ...variant,
            id:
              "id" in variant && typeof variant.id === "number"
                ? variant.id
                : -index - 1,
          })),
        }),
        matchesAdminProduct,
      );
      const saved = await mutateProduct(
        id,
        preview,
        async () => {
          const response = await api.put(
            `/admin/products/${id}`,
            payload,
            tenantId
              ? { headers: { "X-Tenant-Id": tenantId } }
              : undefined,
          );
          return unwrapEntity<AdminProductRow>(response.data);
        },
        (result) =>
          result
            ? updateAdminRow(
                id,
                (product: AdminProductRow) => ({ ...product, ...result }),
                matchesAdminProduct,
              )
            : undefined,
      );

      if (tenantId && can("products.update")) {
        const drafts: VariantImageDraft[] = [];
        const savedVariants = saved?.variants;
        const survivingIds = new Set(
          (savedVariants ?? []).map((variant) => variant.id),
        );
        for (const variant of values.variants) {
          if (
            !values.hasVariants ||
            variant.isDeleted ||
            variant.imageFile === undefined
          )
            continue;
          if (
            variant.id &&
            savedVariants &&
            !survivingIds.has(variant.id)
          )
            continue;
          const previousImageIds = variant.id
            ? productImages
                .filter((image) => image.variant_id === variant.id)
                .map((image) => image.id)
            : [];
          drafts.push({
            sku: variant.sku,
            variantId: variant.id,
            file: variant.imageFile ?? undefined,
            previousImageIds,
          });
        }
        if (savedVariants) {
          for (const variant of values.variants) {
            if (
              !variant.id ||
              survivingIds.has(variant.id) ||
              drafts.some((draft) => draft.sku === variant.sku)
            )
              continue;
            const previousImageIds = productImages
              .filter((image) => image.variant_id === variant.id)
              .map((image) => image.id);
            if (previousImageIds.length > 0)
              drafts.push({
                sku: variant.sku,
                variantId: variant.id,
                previousImageIds,
              });
          }
        }
        if (drafts.length > 0) {
          const uploadDrafts = storageGate.blocked ? drafts.filter(draft => !draft.file) : drafts;
          if (uploadDrafts.length !== drafts.length) toast.warning(storageGate.reason ?? "Không thể tải ảnh mới.");
          const failed = await persistVariantImages({
            productId: Number(id),
            savedVariants,
            drafts: uploadDrafts,
            altText: values.name,
            tenantId,
          });
          void refreshQuota();
          if (failed.length > 0) {
            toast.warning(
              `Không thể cập nhật ảnh cho: ${failed.join(", ")}`,
            );
            await refreshImages(Number(id));
            return;
          }
        }
      }
      toast.success("Cập nhật sản phẩm thành công!");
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
          "Không thể cập nhật sản phẩm",
        ),
      );
    } finally {
      setSubmitting(false);
    }
  };

  return { submitting, onSubmit };
}
