"use client";

import { useState } from "react";
import { useWatch } from "react-hook-form";
import type { Control, UseFormSetValue } from "react-hook-form";
import type {
  LocationFormInput,
  LocationFormOutput,
} from "@/lib/merchant-form-schema";
import type { AddressValue } from "@/lib/provinces";

export default function useLocationAddress(
  control: Control<LocationFormInput, unknown, LocationFormOutput>,
  setValue: UseFormSetValue<LocationFormInput>,
) {
  const street = useWatch({ control, name: "street" });
  const provinceCode = useWatch({ control, name: "province_code" });
  const wardCode = useWatch({ control, name: "ward_code" });
  const [addressNames, setAddressNames] = useState({
    provinceName: "",
    wardName: "",
  });
  const addressValue: AddressValue = {
    street,
    provinceCode,
    wardCode,
    provinceName: addressNames.provinceName,
    wardName: addressNames.wardName,
  };

  const handleAddressChange = (next: AddressValue) => {
    setValue("street", next.street, {
      shouldDirty: true,
      shouldValidate: true,
    });
    setValue("province_code", next.provinceCode, {
      shouldDirty: true,
      shouldValidate: true,
    });
    setValue("ward_code", next.wardCode, {
      shouldDirty: true,
      shouldValidate: true,
    });
    setAddressNames({
      provinceName: next.provinceName,
      wardName: next.wardName,
    });
  };

  const resetAddress = () => {
    setAddressNames({ provinceName: "", wardName: "" });
  };

  return { addressValue, handleAddressChange, resetAddress, addressNames };
}
