"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useQuery } from "@tanstack/react-query";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";

export type LayoutProductImage = {
  variant_id?: number | null;
  is_thumbnail?: boolean;
  media?: { url?: string; original_name?: string } | null;
};

export type LayoutProductAttributeValue = {
  id: number;
  value?: string;
  label?: string;
  attribute?: { id?: number; name?: string; code?: string };
};

export type LayoutProductVariant = {
  id: number;
  sku: string;
  price: string | number;
  compare_at_price?: string | number | null;
  stock_quantity?: number;
  available?: number;
  options_summary?: Record<string, string> | null;
  attribute_values?: LayoutProductAttributeValue[];
};

export type LayoutProduct = {
  id: number;
  name: string;
  slug: string;
  brand?: string | null;
  base_price: string | number;
  description?: string | null;
  specs?: unknown;
  category?: { id: number; name: string; slug?: string } | null;
  category_id?: number | null;
  thumbnail?: LayoutProductImage | null;
  images?: LayoutProductImage[];
  variants?: LayoutProductVariant[];
};

export type ProductLayoutMode = "editor" | "storefront";

type ProductLayoutContextValue = {
  mode: ProductLayoutMode;
  isAdminPreview: boolean;
  identifier?: string;
  categoryId?: number | null;
  product: LayoutProduct | null;
  loading: boolean;
  error: boolean;
  variants: LayoutProductVariant[];
  attributeGroups: Record<string, string[]>;
  selectedOptions: Record<string, string>;
  selectedVariant: LayoutProductVariant | null;
  isOptionAvailable: (key: string, value: string) => boolean;
  selectOption: (key: string, value: string) => void;
  clearSelection: () => void;
  quantity: number;
  setQuantity: (quantity: number) => void;
  selectedImage: string | null;
  galleryUrls: string[];
  showGalleryThumbs: boolean;
  selectImage: (url: string) => void;
};

const defaultContext: ProductLayoutContextValue = {
  mode: "storefront",
  isAdminPreview: false,
  product: null,
  loading: false,
  error: false,
  variants: [],
  attributeGroups: {},
  selectedOptions: {},
  selectedVariant: null,
  isOptionAvailable: () => false,
  selectOption: () => {},
  clearSelection: () => {},
  quantity: 1,
  setQuantity: () => {},
  selectedImage: null,
  galleryUrls: [],
  showGalleryThumbs: false,
  selectImage: () => {},
};

const ProductLayoutContext = createContext<ProductLayoutContextValue>(defaultContext);

const variantStock = (variant: LayoutProductVariant): number => {
  const available = variant.available ?? variant.stock_quantity ?? 0;
  return Number.isFinite(Number(available)) ? Math.max(0, Number(available)) : 0;
};

export const variantStockQuantity = variantStock;

const optionsOf = (variant: LayoutProductVariant): Record<string, string> => {
  const summary = variant.options_summary;
  if (summary && typeof summary === "object" && !Array.isArray(summary)) {
    return Object.fromEntries(
      Object.entries(summary).map(([key, value]) => [key, String(value)]),
    );
  }

  const derived: Record<string, string> = {};
  for (const entry of variant.attribute_values ?? []) {
    const key = entry.attribute?.name || entry.attribute?.code;
    const value = entry.label || entry.value;
    if (key && value) {
      derived[key] = String(value);
    }
  }
  return derived;
};

export const normalizeLayoutProduct = (raw: unknown): LayoutProduct | null => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return null;
  }

  const product = raw as LayoutProduct;
  if (typeof product.id !== "number" && typeof product.id !== "string") {
    return null;
  }

  const variants = Array.isArray(product.variants) ? product.variants : [];
  const images = Array.isArray(product.images) ? product.images : [];

  return {
    ...product,
    id: Number(product.id),
    name: product.name || "Sản phẩm",
    slug: product.slug || String(product.id),
    variants: variants.filter((variant) => variant && typeof variant.id === "number"),
    images: images.filter((image) => image && typeof image === "object"),
  };
};

export function ProductLayoutProvider({
  identifier,
  categoryId,
  mode = "storefront",
  children,
}: {
  identifier?: string;
  categoryId?: number | null;
  mode?: ProductLayoutMode;
  children: ReactNode;
}) {
  const trimmedIdentifier = identifier?.trim();

  if (!trimmedIdentifier) {
    const inactiveValue: ProductLayoutContextValue = {
      ...defaultContext,
      mode,
      isAdminPreview: mode === "editor",
      categoryId: categoryId ?? null,
    };
    return (
      <ProductLayoutContext.Provider value={inactiveValue}>
        {children}
      </ProductLayoutContext.Provider>
    );
  }

  return (
    <ActiveProductLayoutProvider
      identifier={trimmedIdentifier}
      categoryId={categoryId}
      mode={mode}
    >
      {children}
    </ActiveProductLayoutProvider>
  );
}

function ActiveProductLayoutProvider({
  identifier,
  categoryId,
  mode = "storefront",
  children,
}: {
  identifier: string;
  categoryId?: number | null;
  mode?: ProductLayoutMode;
  children: ReactNode;
}) {
  const isAdminPreview = mode === "editor";
  const trimmedIdentifier = identifier.trim();

  const query = useQuery({
    queryKey: isAdminPreview
      ? ["admin", "product-layout-preview", trimmedIdentifier]
      : ["products", String(trimmedIdentifier), "layout"],
    queryFn: async () => {
      const response = await api.get(
        `${isAdminPreview ? "/admin/products" : "/products"}/${encodeURIComponent(
          trimmedIdentifier,
        )}`,
      );
      return normalizeLayoutProduct(unwrapData(response.data));
    },
    enabled: Boolean(trimmedIdentifier),
  });

  const product = query.data ?? null;
  const variants = useMemo(() => product?.variants ?? [], [product]);

  const [optionsChoice, setOptionsChoice] = useState<{
    productId: number;
    options: Record<string, string>;
  } | null>(null);
  const [imageChoice, setImageChoice] = useState<{
    productId: number;
    variantId: number | null;
    url: string;
  } | null>(null);
  const [quantity, setQuantityState] = useState(1);

  const defaultVariant = variants[0] ?? null;
  const explicitOptions =
    optionsChoice && product && optionsChoice.productId === product.id
      ? optionsChoice.options
      : null;

  const selectedVariant =
    explicitOptions === null
      ? defaultVariant
      : Object.keys(explicitOptions).length === 0
        ? null
        : (variants.find((variant) => {
            const variantOptions = optionsOf(variant);
            const variantEntries = Object.entries(variantOptions);
            const explicitEntries = Object.entries(explicitOptions);
            return (
              variantEntries.length === explicitEntries.length &&
              explicitEntries.every(([key, value]) => variantOptions[key] === value)
            );
          }) ?? null);

  const selectedOptions = useMemo(
    () => explicitOptions ?? (defaultVariant ? optionsOf(defaultVariant) : {}),
    [defaultVariant, explicitOptions],
  );
  const selectedVariantId = selectedVariant?.id ?? null;

  const attributeGroups = useMemo<Record<string, string[]>>(() => {
    const groups: Record<string, string[]> = {};
    for (const variant of variants) {
      for (const [key, value] of Object.entries(optionsOf(variant))) {
        if (!groups[key]) {
          groups[key] = [];
        }
        if (!groups[key].includes(value)) {
          groups[key].push(value);
        }
      }
    }
    return groups;
  }, [variants]);

  const imageEntries = useMemo<LayoutProductImage[]>(() => {
    if (!product) {
      return [];
    }
    return [product.thumbnail, ...(product.images ?? [])].filter(
      (entry): entry is LayoutProductImage => Boolean(entry),
    );
  }, [product]);

  const galleryUrls = useMemo(() => {
    const urls = imageEntries
      .filter((entry) => entry.variant_id === null || entry.variant_id === undefined)
      .map((entry) => entry.media?.url)
      .filter((url): url is string => typeof url === "string" && url.length > 0);
    return Array.from(new Set(urls));
  }, [imageEntries]);

  const variantImage = useMemo(() => {
    if (selectedVariantId === null) {
      return null;
    }
    return (
      imageEntries
        .filter((entry) => entry.variant_id === selectedVariantId)
        .map((entry) => entry.media?.url)
        .find((url): url is string => typeof url === "string" && url.length > 0) ?? null
    );
  }, [imageEntries, selectedVariantId]);

  const defaultImage = variantImage ?? galleryUrls[0] ?? null;
  const selectedImage =
    imageChoice &&
    product &&
    imageChoice.productId === product.id &&
    imageChoice.variantId === selectedVariantId &&
    galleryUrls.includes(imageChoice.url)
      ? imageChoice.url
      : defaultImage;
  const showGalleryThumbs =
    galleryUrls.length > 1 ||
    (galleryUrls.length === 1 && galleryUrls[0] !== defaultImage);

  const isOptionAvailable = useCallback(
    (key: string, value: string): boolean => {
      if (!variants.length) {
        return false;
      }
      const requiredEntries = Object.entries({ ...selectedOptions, [key]: value });
      return variants.some((variant) => {
        const variantOptions = optionsOf(variant);
        return requiredEntries.every(([optionKey, optionValue]) => variantOptions[optionKey] === optionValue);
      });
    },
    [selectedOptions, variants],
  );

  const selectOption = useCallback(
    (key: string, value: string) => {
      if (!product || !isOptionAvailable(key, value)) {
        return;
      }
      setImageChoice(null);
      setOptionsChoice({
        productId: product.id,
        options: { ...selectedOptions, [key]: value },
      });
    },
    [isOptionAvailable, product, selectedOptions],
  );

  const clearSelection = useCallback(() => {
    if (!product) {
      return;
    }
    setImageChoice(null);
    setOptionsChoice({ productId: product.id, options: {} });
  }, [product]);

  const selectImage = useCallback(
    (url: string) => {
      if (!product) {
        return;
      }
      setImageChoice({ productId: product.id, variantId: selectedVariantId, url });
    },
    [product, selectedVariantId],
  );

  const setQuantity = useCallback(
    (next: number) => {
      const max = selectedVariant ? variantStock(selectedVariant) : Number.POSITIVE_INFINITY;
      const rounded = Number.isFinite(Number(next)) ? Math.round(Number(next)) : 1;
      const upper = Number.isFinite(max) ? Math.max(1, max) : 999;
      setQuantityState(Math.min(Math.max(rounded, 1), upper));
    },
    [selectedVariant],
  );

  const value = useMemo<ProductLayoutContextValue>(
    () => ({
      mode,
      isAdminPreview,
      identifier: trimmedIdentifier,
      categoryId: categoryId ?? null,
      product,
      loading: Boolean(trimmedIdentifier) && query.isPending,
      error: Boolean(trimmedIdentifier) && query.isError,
      variants,
      attributeGroups,
      selectedOptions,
      selectedVariant,
      isOptionAvailable,
      selectOption,
      clearSelection,
      quantity,
      setQuantity,
      selectedImage,
      galleryUrls,
      showGalleryThumbs,
      selectImage,
    }),
    [
      attributeGroups,
      categoryId,
      clearSelection,
      galleryUrls,
      isAdminPreview,
      isOptionAvailable,
      mode,
      product,
      quantity,
      query.isError,
      query.isPending,
      selectImage,
      selectOption,
      selectedImage,
      selectedOptions,
      selectedVariant,
      setQuantity,
      showGalleryThumbs,
      trimmedIdentifier,
      variants,
    ],
  );

  return <ProductLayoutContext.Provider value={value}>{children}</ProductLayoutContext.Provider>;
}

export const useProductLayoutContext = (): ProductLayoutContextValue =>
  useContext(ProductLayoutContext);
