"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { UseFormReset } from "react-hook-form";
import { toast } from "sonner";
import api from "@/lib/api";
import { unwrapData, unwrapList } from "@/lib/apiEnvelope";
import type { ProductFormValues } from "@/lib/product-form-schema";
import {
  buildProductFormValues,
  mapProductGallery,
  type AdminProduct,
  type ProductCategory,
  type ProductGalleryImage,
} from "./types";

export default function useEditProductData({
  identifier,
  tenantId,
  reset,
}: {
  identifier: string;
  tenantId: string | null | undefined;
  reset: UseFormReset<ProductFormValues>;
}) {
  const [loading, setLoading] = useState(true);
  const [productId, setProductId] = useState(0);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [productImages, setProductImages] = useState<ProductGalleryImage[]>([]);
  const hydratedRef = useRef<string | null>(null);
  const requestIdRef = useRef(0);

  const fetchData = useCallback(async () => {
    const requestId = ++requestIdRef.current;
    const requestTenant = tenantId;
    const headers = requestTenant
      ? { headers: { "X-Tenant-Id": requestTenant } }
      : undefined;

    setLoading(true);
    try {
      const [productRes, catsRes] = await Promise.all([
        api.get(`/admin/products/${identifier}`, headers),
        api.get("/admin/categories", headers),
      ]);

      if (requestId !== requestIdRef.current) return;

      const product = unwrapData<AdminProduct>(productRes.data);

      setCategories(unwrapList<ProductCategory>(catsRes.data));
      setProductId(product.id);
      setProductImages(mapProductGallery(product).images);

      // Hydrate once per tenant + product identity so a later refresh (for
      // example after a variant-image failure) never discards in-progress edits,
      // while switching tenant re-hydrates even when the route stays the same.
      const hydrationKey = `${requestTenant ?? ""}:${identifier}`;
      if (hydratedRef.current !== hydrationKey) {
        reset(buildProductFormValues(product));
        hydratedRef.current = hydrationKey;
      }
    } catch {
      if (requestId === requestIdRef.current) {
        toast.error("Không thể tải thông tin sản phẩm");
      }
    } finally {
      if (requestId === requestIdRef.current) setLoading(false);
    }
  }, [identifier, tenantId, reset]);

  useEffect(() => {
    const load = async () => {
      if (identifier) {
        await fetchData();
      }
    };
    load();
    return () => {
      requestIdRef.current += 1;
    };
  }, [identifier, fetchData]);

  return {
    loading,
    productId,
    categories,
    productImages,
    setProductImages,
  };
}
