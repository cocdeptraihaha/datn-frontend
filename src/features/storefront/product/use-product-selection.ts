"use client";

import { useState } from "react";
import { PRODUCT_FALLBACK_IMAGE, type ProductDetail } from "./types";

type ImageChoice = { productId: number; variantId: number | null; url: string };
type OptionsChoice = { productId: number; options: Record<string, string> };

const firstGalleryUrl = (entries: ProductDetail["images"]): string | undefined =>
  (entries ?? [])
    .map((entry) => entry?.media?.url)
    .find((url): url is string => typeof url === "string" && url.length > 0);

export function useProductSelection(product: ProductDetail | null) {
  const [imageChoice, setImageChoice] = useState<ImageChoice | null>(null);
  const [optionsChoice, setOptionsChoice] = useState<OptionsChoice | null>(null);

  const defaultVariant = product?.variants?.[0] ?? null;

  const explicitOptions =
    optionsChoice && product && optionsChoice.productId === product.id ? optionsChoice.options : null;
  const selectedVariant =
    explicitOptions === null
      ? defaultVariant
      : Object.keys(explicitOptions).length === 0
        ? null
        : product?.variants?.find((variant) => {
            const variantOptions = variant.options_summary ?? {};
            const variantEntries = Object.entries(variantOptions);
            const explicitEntries = Object.entries(explicitOptions);
            return (
              variantEntries.length === explicitEntries.length &&
              explicitEntries.every(([key, value]) => variantOptions[key] === value)
            );
          }) ?? null;
  const selectedOptions = explicitOptions ?? defaultVariant?.options_summary ?? {};
  const selectedVariantId = selectedVariant?.id ?? null;

  const galleryEntries = product
    ? [product.thumbnail, ...(product.images ?? [])].flatMap((entry) => (entry ? [entry] : []))
    : [];
  const selectedVariantImage =
    selectedVariantId === null
      ? undefined
      : firstGalleryUrl(galleryEntries.filter((entry) => entry.variant_id === selectedVariantId));
  const galleryUrls = Array.from(
    new Set(
      galleryEntries
        .filter((entry) => entry.variant_id === null || entry.variant_id === undefined)
        .map((entry) => entry.media?.url)
        .filter((url): url is string => typeof url === "string" && url.length > 0),
    ),
  );
  const variantDefaultImage = selectedVariantImage ?? galleryUrls[0] ?? PRODUCT_FALLBACK_IMAGE;
  const showGalleryThumbs =
    galleryUrls.length > 1 ||
    (galleryUrls.length === 1 && galleryUrls[0] !== variantDefaultImage);
  const selectedImage =
    imageChoice &&
    product &&
    imageChoice.productId === product.id &&
    imageChoice.variantId === selectedVariantId &&
    galleryUrls.includes(imageChoice.url)
      ? imageChoice.url
      : variantDefaultImage;

  const attributeGroups: Record<string, string[]> = {};
  if (product?.variants) {
    product.variants.forEach((variant) => {
      if (variant.options_summary) {
        Object.entries(variant.options_summary).forEach(([attrKey, val]) => {
          if (!attributeGroups[attrKey]) {
            attributeGroups[attrKey] = [];
          }
          if (!attributeGroups[attrKey].includes(val)) {
            attributeGroups[attrKey].push(val);
          }
        });
      }
    });
  }

  const isOptionAvailable = (key: string, value: string): boolean => {
    const variants = product?.variants;
    if (!variants?.length) return false;
    const requiredEntries = Object.entries({ ...selectedOptions, [key]: value });
    return variants.some((variant) => {
      const variantOptions = variant.options_summary ?? {};
      return requiredEntries.every(([k, v]) => variantOptions[k] === v);
    });
  };

  const handleSelectOption = (attrKey: string, val: string) => {
    if (!product) return;
    if (!isOptionAvailable(attrKey, val)) return;

    setImageChoice(null);
    setOptionsChoice({
      productId: product.id,
      options: { ...selectedOptions, [attrKey]: val },
    });
  };

  const resetSelection = () => {
    if (!product) return;
    setImageChoice(null);
    setOptionsChoice({ productId: product.id, options: {} });
  };

  return {
    selectedVariant,
    selectedOptions,
    selectedVariantId,
    selectedImage,
    galleryUrls,
    showGalleryThumbs,
    attributeGroups,
    isOptionAvailable,
    handleSelectOption,
    resetSelection,
    setImageChoice,
  };
}
