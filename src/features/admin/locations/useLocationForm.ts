"use client";

import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import {
  locationFormSchema,
  mapMerchantApiErrors,
  type LocationFormInput,
  type LocationFormOutput,
} from "@/lib/merchant-form-schema";
import { buildAddressLabel } from "@/lib/provinces";
import useLocationAddress from "./useLocationAddress";
import useLocationMutations from "./useLocationMutations";
import type { Location } from "./types";

export default function useLocationForm() {
  const { createLocation, updateLocationAddress } = useLocationMutations();
  const [editingLocation, setEditingLocation] = useState<Location | null>(null);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    setError,
    setFocus,
    control,
    formState: { errors },
  } = useForm<LocationFormInput, unknown, LocationFormOutput>({
    resolver: zodResolver(locationFormSchema),
    defaultValues: {
      name: "",
      code: "",
      province_code: null,
      ward_code: null,
      street: "",
    },
    mode: "onTouched",
  });

  const { addressValue, handleAddressChange, resetAddress, addressNames } =
    useLocationAddress(control, setValue);

  const openModal = () => {
    setEditingLocation(null);
    reset({
      name: "",
      code: "",
      province_code: null,
      ward_code: null,
      street: "",
    });
    resetAddress();
    setIsModalOpen(true);
  };

  const openEditModal = (location: Location) => {
    setEditingLocation(location);
    reset({
      name: location.name,
      code: location.code,
      province_code: null,
      ward_code: null,
      street: "",
    });
    resetAddress();
    setIsModalOpen(true);
  };

  const closeModal = () => setIsModalOpen(false);

  const onSubmit = async (values: LocationFormOutput) => {
    if (isSubmitting) return;
    if (editingLocation && !values.street.trim()) {
      setError("street", { type: "required", message: "Vui lòng nhập địa chỉ nhận hàng cụ thể." });
      return;
    }

    const payload = {
      name: values.name,
      code: values.code,
      province_id: values.province_code,
      district_id: null,
      address: buildAddressLabel(
        values.street,
        addressNames.wardName,
        addressNames.provinceName,
      ),
    };
    setIsSubmitting(true);
    setIsModalOpen(false);

    try {
      if (editingLocation) {
        await updateLocationAddress(editingLocation.id, {
          province_id: payload.province_id,
          district_id: payload.district_id,
          address: payload.address,
        });
      } else {
        await createLocation(payload);
      }
      reset({
        name: "",
        code: "",
        province_code: null,
        ward_code: null,
        street: "",
      });
      resetAddress();
      toast.success(editingLocation ? "Đã cập nhật địa chỉ kho" : "Đã thêm kho hàng");
    } catch (err: unknown) {
      setIsModalOpen(true);
      console.error("Failed to add location", err);
      const data = (
        err as {
          response?: {
            data?: {
              message?: string;
              errors?: Record<string, string[] | string>;
            };
          };
        }
      ).response?.data;
      const mapped = mapMerchantApiErrors(data?.errors, (path) => {
        if (path === "name" || path === "code") return path;
        if (path === "province_id") return "province_code";
        if (path === "address") return "street";
        return null;
      });
      for (const field of mapped.fields) {
        setError(field.path as keyof LocationFormInput, {
          type: "server",
          message: field.message,
        });
      }
      if (mapped.fields.length > 0) {
        setFocus(mapped.fields[0].path as keyof LocationFormInput);
      }
      toast.error(
        data?.message ||
          (mapped.fields.length > 0
            ? "Vui lòng kiểm tra lại các trường được đánh dấu."
            : editingLocation ? "Không thể cập nhật địa chỉ kho" : "Không thể thêm kho hàng"),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    isModalOpen,
    isSubmitting,
    register,
    errors,
    addressValue,
    handleAddressChange,
    onSubmit: handleSubmit(onSubmit),
    openModal,
    openEditModal,
    editingLocation,
    closeModal,
  };
}
