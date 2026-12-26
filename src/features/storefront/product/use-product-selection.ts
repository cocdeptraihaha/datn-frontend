"use client";

import { useState } from "react";
import type { ProductDetail } from "./types";
import { resolveProductImages } from "./product-images";
import {
  buildVariantOptionModel,
  isVariantOptionAvailable,
  resolveVariantSelection,
  selectVariantOption,
  variantOptionStockState,
} from "./variant-selection";

type ImageChoice = { productId: number; variantId: number | null; url: string };
type OptionsChoice = { productId: number; options: Record<string, string> };

export function useProductSelection(product: ProductDetail | null) {
  const [imageChoice, setImageChoice] = useState<ImageChoice | null>(null);
  const [optionsChoice, setOptionsChoice] = useState<OptionsChoice | null>(null);

  const variants = product?.variants ?? [];
  const model = buildVariantOptionModel(variants);

  const explicitOptions =
    optionsChoice && product && optionsChoice.productId === product.id ? optionsChoice.options : null;
  const { selectedVariant, selectedOptions } = resolveVariantSelection(model, explicitOptions);
  const selectedVariantId = selectedVariant?.id ?? null;

  const { defaultImage, galleryUrls, showGalleryThumbs } = resolveProductImages(
    product,
    selectedVariantId,
  );
  const selectedImage =
    imageChoice &&
    product &&
    imageChoice.productId === product.id &&
    imageChoice.variantId === selectedVariantId &&
    galleryUrls.includes(imageChoice.url)
      ? imageChoice.url
      : defaultImage;

  const isOptionAvailable = (key: string, value: string): boolean =>
    isVariantOptionAvailable(model, selectedOptions, key, value);

  const optionStockState = (key: string, value: string) => variantOptionStockState(model, selectedOptions, key, value);

  const handleSelectOption = (attrKey: string, val: string) => {
    if (!product) return;
    const nextOptions = selectVariantOption(model, selectedOptions, attrKey, val);
    if (!nextOptions) return;

    const nextSelection = resolveVariantSelection(model, nextOptions);
    const nextVariantId = nextSelection.selectedVariant?.id ?? null;
    if (nextVariantId !== selectedVariantId) {
      setImageChoice(null);
    }
    setOptionsChoice({
      productId: product.id,
      options: nextOptions,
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
    attributeGroups: model.attributeGroups,
    optionColors: model.optionColors,
    isOptionAvailable,
    optionStockState,
    handleSelectOption,
    resetSelection,
    setImageChoice,
  };
}
