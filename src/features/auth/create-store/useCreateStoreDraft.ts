"use client";

import type { ChangeEvent } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  createStoreSchema,
  type CreateStoreFormValues,
} from "@/lib/auth-storefront-schema";
import { slugifyStoreName } from "./createStoreDraft";

export function useCreateStoreDraft() {
  const {
    register,
    handleSubmit,
    setValue,
    control,
    setError,
    setFocus,
    trigger,
    formState: { errors },
  } = useForm<CreateStoreFormValues>({
    resolver: zodResolver(createStoreSchema),
    defaultValues: { store_name: "", domain: "" },
    mode: "onTouched",
  });

  const storeNameValue = useWatch({ control, name: "store_name" }) ?? "";
  const domainValue = useWatch({ control, name: "domain" }) ?? "";

  const { onChange: onStoreNameChange, ...storeNameField } = register("store_name");
  const { onChange: onDomainChange, ...domainField } = register("domain");

  const handleStoreNameChange = (event: ChangeEvent<HTMLInputElement>) => {
    void onStoreNameChange(event);
    setValue("domain", slugifyStoreName(event.target.value), {
      shouldValidate: false,
    });
  };

  const handleDomainChange = (event: ChangeEvent<HTMLInputElement>) => {
    event.target.value = event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "");
    void onDomainChange(event);
  };

  return {
    errors,
    storeNameValue,
    domainValue,
    storeNameField,
    domainField,
    handleStoreNameChange,
    handleDomainChange,
    handleSubmit,
    setError,
    setFocus,
    trigger,
  };
}
