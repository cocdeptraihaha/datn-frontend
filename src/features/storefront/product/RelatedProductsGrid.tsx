"use client";

import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { ShoppingBag } from "lucide-react";
import api from "@/lib/api";
import { unwrapList } from "@/lib/apiEnvelope";
import { queryKeys } from "@/lib/query-keys";
import ProductCard, { type ProductData } from "@/components/storefront/ProductCard";
import type { ProductRelatedProps } from "@/page-builder/types";

const gridColumns: Record<number, string> = {
  1: "grid-cols-1",
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-2 sm:grid-cols-3",
  4: "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4",
};

export const RELATED_PRODUCTS_DEFAULT_LIMIT = 8;
export const RELATED_PRODUCTS_MAX_LIMIT = 24;

export const clampRelatedLimit = (limit?: number): number =>
  Math.min(
    Math.max(Math.round(Number(limit) || RELATED_PRODUCTS_DEFAULT_LIMIT), 1),
    RELATED_PRODUCTS_MAX_LIMIT,
  );

export const clampRelatedColumns = (columns?: number): number =>
  Math.min(Math.max(Math.round(Number(columns) || 4), 1), 4);

const readTenantScope = (isAdminPreview: boolean): string => {
  if (typeof window === "undefined") {
    return "";
  }
  const host = window.location.hostname || "";
  if (!isAdminPreview) {
    return host;
  }
  try {
    const tenantId = window.localStorage.getItem("tenant_id") || "";
    return tenantId ? `${host}:${tenantId}` : host;
  } catch {
    return host;
  }
};

const uniqueRelatedProducts = (
  payload: unknown,
  options: { productId: string; productSlug?: string; limit: number },
): ProductData[] => {
  const seen = new Set<string>();
  const result: ProductData[] = [];

  for (const item of unwrapList<ProductData>(payload)) {
    if (!item || item.id === null || item.id === undefined) {
      continue;
    }
    const idKey = String(item.id);
    if (options.productId && idKey === options.productId) {
      continue;
    }
    if (options.productSlug && item.slug && item.slug === options.productSlug) {
      continue;
    }
    if (seen.has(idKey)) {
      continue;
    }
    seen.add(idKey);
    result.push(item);
    if (result.length >= options.limit) {
      break;
    }
  }

  return result;
};

export type RelatedProductsGridProps = {
  title?: string;
  source?: ProductRelatedProps["source"];
  categorySlug?: string | null;
  identifier?: string;
  productId?: number | string | null;
  productSlug?: string | null;
  isAdminPreview?: boolean;
  productLoading?: boolean;
  productError?: boolean;
  limit?: number;
  columns?: number;
  showPrice?: boolean;
  className?: string;
};

export default function RelatedProductsGrid({
  title,
  source,
  categorySlug,
  identifier,
  productId,
  productSlug,
  isAdminPreview = false,
  productLoading = false,
  productError = false,
  limit = RELATED_PRODUCTS_DEFAULT_LIMIT,
  columns = 4,
  showPrice = true,
  className = "",
}: RelatedProductsGridProps) {
  const resolvedSource = source ?? "same_category";
  const isSemantic = resolvedSource === "semantic";
  const safeLimit = clampRelatedLimit(limit);
  const safeColumns = clampRelatedColumns(columns);
  const productIdKey = productId === null || productId === undefined ? "" : String(productId);
  const publicIdentifier = productSlug || identifier || productIdKey;
  const tenantKey = readTenantScope(isAdminPreview);

  const legacyParams = isAdminPreview
    ? {
        per_page: safeLimit + 1,
        is_active: 1,
        category_slug: resolvedSource === "latest" ? undefined : categorySlug || undefined,
      }
    : {
        per_page: safeLimit + 1,
        sort: "latest",
        category_slug: resolvedSource === "latest" ? undefined : categorySlug || undefined,
      };

  const queryKey = isSemantic
    ? isAdminPreview
      ? (["admin", "products", tenantKey, productIdKey, "related", { limit: safeLimit }] as const)
      : (["products", tenantKey, productIdKey, "related", { limit: safeLimit }] as const)
    : ([
        ...(isAdminPreview ? queryKeys.adminProducts(legacyParams) : queryKeys.products(legacyParams)),
        "related",
        tenantKey,
        productIdKey,
        resolvedSource,
      ] as const);

  const canFetch = productIdKey !== "" && (isAdminPreview || publicIdentifier !== "");

  const query = useQuery({
    queryKey,
    queryFn: async () => {
      if (isSemantic) {
        const path = isAdminPreview
          ? `/admin/products/${encodeURIComponent(productIdKey)}/related`
          : `/products/${encodeURIComponent(publicIdentifier)}/related`;
        return (await api.get(path, { params: { limit: safeLimit } })).data;
      }

      return (
        await api.get(isAdminPreview ? "/admin/products" : "/products", {
          params: legacyParams,
        })
      ).data;
    },
    enabled: canFetch,
  });

  const products = useMemo(
    () =>
      uniqueRelatedProducts(query.data, {
        productId: productIdKey,
        productSlug: productSlug || undefined,
        limit: safeLimit,
      }),
    [productIdKey, productSlug, query.data, safeLimit],
  );

  const loading = productLoading || (canFetch && query.isPending);
  const gridClass = gridColumns[safeColumns];

  if (isSemantic && !isAdminPreview) {
    if (
      !loading &&
      (query.isError || productError || productIdKey === "" || products.length === 0)
    ) {
      return null;
    }
  }

  const previewMessage = !productIdKey
    ? productLoading
      ? null
      : productError
        ? "Không tải được sản phẩm xem trước."
        : "Chọn sản phẩm xem trước để hiển thị gợi ý sản phẩm."
    : query.isError
      ? "Không tải được sản phẩm gợi ý."
      : products.length === 0 && !loading
        ? "Chưa có sản phẩm gợi ý cho sản phẩm này."
        : null;

  const legacyEmpty = !loading && products.length === 0;

  return (
    <section className={`space-y-5 max-sm:mt-2 max-sm:min-w-0 max-sm:space-y-4 ${className}`.trim()}>
      {title ? (
        <h2 className="text-2xl font-black tracking-tight text-tenant-foreground max-sm:break-words">
          {title}
        </h2>
      ) : null}

      {loading ? (
        <div className={`grid gap-4 sm:gap-6 max-sm:gap-3 ${gridClass}`}>
          {Array.from({ length: Math.min(safeLimit, 8) }).map((_, index) => (
            <div
              key={index}
              className="overflow-hidden rounded-3xl border border-tenant-foreground/10 bg-tenant-surface shadow-sm"
            >
              <div className="aspect-square w-full animate-pulse bg-tenant-background" />
              <div className="space-y-2 p-4">
                <div className="h-3 w-2/3 animate-pulse rounded-full bg-tenant-background" />
                <div className="h-4 w-1/2 animate-pulse rounded-full bg-tenant-background" />
              </div>
            </div>
          ))}
        </div>
      ) : isSemantic && isAdminPreview && previewMessage ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-tenant-foreground/10 bg-tenant-surface/70 py-10 sf-muted max-sm:break-words max-sm:text-base">
          <ShoppingBag className="h-7 w-7" />
          <p className="text-sm max-sm:text-base">{previewMessage}</p>
        </div>
      ) : legacyEmpty ? (
        <div className="flex flex-col items-center gap-2 rounded-2xl border border-dashed border-tenant-foreground/10 bg-tenant-surface/70 py-10 sf-muted max-sm:break-words max-sm:text-base">
          <ShoppingBag className="h-7 w-7" />
          <p className="text-sm max-sm:text-base">Chưa có sản phẩm liên quan.</p>
        </div>
      ) : (
        <div className={`grid gap-4 sm:gap-6 max-sm:gap-3 ${gridClass}`}>
          {products.map((item) => (
            <ProductCard key={item.id} product={item} showPrice={showPrice} />
          ))}
        </div>
      )}
    </section>
  );
}
