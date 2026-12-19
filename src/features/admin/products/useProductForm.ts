"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useFieldArray, useForm, useWatch } from "react-hook-form";
import {
  createEmptyProductForm,
  productFormSchema,
  type ProductFormValues,
} from "@/lib/product-form-schema";

export default function useProductForm() {
  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productFormSchema),
    defaultValues: createEmptyProductForm(),
    mode: "onTouched",
  });

  const {
    fields: specFields,
    append: appendSpec,
    remove: removeSpec,
  } = useFieldArray({ control: form.control, name: "specs" });
  const {
    fields: variantFields,
    append: appendVariant,
    remove: removeVariant,
  } = useFieldArray({ control: form.control, name: "variants" });

  const hasVariants = useWatch({ control: form.control, name: "hasVariants" });
  const watchedVariants =
    useWatch({ control: form.control, name: "variants" }) ?? [];
  const watchedSpecs = useWatch({ control: form.control, name: "specs" }) ?? [];

  const addSpec = () => {
    appendSpec({ key: "", value: "" });
  };

  const addVariant = () => {
    const values = form.getValues();
    appendVariant({
      sku: `${values.name ? values.name.substring(0, 3).toUpperCase() : "SKU"}-${Date.now().toString().slice(-4)}`,
      price: values.base_price ?? 0,
      compare_at_price: null,
      stock_quantity: 10,
      attribute_value_ids: [],
    });
  };

  return {
    form,
    specFields,
    addSpec,
    removeSpec,
    variantFields,
    addVariant,
    removeVariant,
    hasVariants,
    watchedVariants,
    watchedSpecs,
  };
}

export type ProductFormController = ReturnType<typeof useProductForm>;
