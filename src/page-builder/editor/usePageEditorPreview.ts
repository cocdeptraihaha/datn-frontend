"use client";

import { useCallback, useEffect, useState } from "react";
import api from "@/lib/api";
import { unwrapList } from "@/lib/apiEnvelope";
import type { LayoutSlugInfo } from "@/page-builder/layout-slugs";
import type {
  PreviewCategoryOption,
  PreviewProductOption,
} from "@/page-builder/editor/editor-types";

export function usePageEditorPreview(layoutInfo: LayoutSlugInfo | null) {
  const [previewProducts, setPreviewProducts] = useState<PreviewProductOption[]>([]);
  const [previewCategories, setPreviewCategories] = useState<PreviewCategoryOption[]>([]);
  const [previewProductId, setPreviewProductId] = useState(
    layoutInfo?.productId ? String(layoutInfo.productId) : "",
  );
  const [previewCategoryId, setPreviewCategoryId] = useState(
    layoutInfo?.categoryId ? String(layoutInfo.categoryId) : "",
  );
  const [previewCollectionSlug, setPreviewCollectionSlug] = useState("all");

  useEffect(() => {
    if (!layoutInfo) {
      return;
    }

    let active = true;
    const params = { per_page: 100 };
    void Promise.all([
      api.get("/admin/products", { params: { ...params, is_active: 1 } }),
      api.get("/admin/categories", { params }),
    ])
      .then(([productRes, categoryRes]) => {
        if (!active) {
          return;
        }
        const products = unwrapList<{
          id: number;
          name: string;
          category_id?: number | null;
          category?: { id?: number } | null;
        }>(productRes.data).map((row) => ({
          id: row.id,
          name: row.name,
          categoryId: row.category_id ?? row.category?.id ?? null,
        }));
        const categories = unwrapList<{ id: number; name: string; slug: string }>(
          categoryRes.data,
        ).map((row) => ({ id: row.id, name: row.name, slug: row.slug }));

        setPreviewProducts(products);
        setPreviewCategories(categories);
        setPreviewProductId((current) => {
          if (current) {
            return current;
          }
          if (layoutInfo.productId) {
            return String(layoutInfo.productId);
          }
          if (layoutInfo.categoryId) {
            const matching = products.find((item) => item.categoryId === layoutInfo.categoryId);
            if (matching) {
              return String(matching.id);
            }
          }
          return products[0] ? String(products[0].id) : "";
        });
        setPreviewCategoryId((current) => {
          if (current) {
            return current;
          }
          return layoutInfo.categoryId ? String(layoutInfo.categoryId) : "";
        });
      })
      .catch((error) => {
        console.error("[page-editor] cannot load layout preview options", error);
      });

    return () => {
      active = false;
    };
  }, [layoutInfo]);

  const handlePreviewCategoryChange = useCallback(
    (value: string) => {
      setPreviewCategoryId(value);
      if (!value) {
        return;
      }
      const categoryId = Number(value);
      const matching = previewProducts.find((item) => item.categoryId === categoryId);
      if (matching) {
        setPreviewProductId(String(matching.id));
      }
    },
    [previewProducts],
  );

  return {
    previewProducts,
    previewCategories,
    previewProductId,
    previewCategoryId,
    previewCollectionSlug,
    setPreviewProductId,
    setPreviewCollectionSlug,
    handlePreviewCategoryChange,
  };
}
