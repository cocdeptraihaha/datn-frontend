"use client";

import { useEffect, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import AddressFields from "@/components/address/AddressFields";
import type { TenantCustomer } from "@/components/storefront/CustomerAuthProvider";
import customerApi from "@/lib/customerApi";
import { parseStoredAddress, type AddressValue, type StoredAddress } from "@/lib/provinces";
import {
  CUSTOMER_ADDRESS_FIELD_MAP,
  customerAddressFormSchema,
  mapLaravelErrors,
  readApiError,
  type CustomerAddressFormValues,
} from "@/lib/auth-storefront-schema";
import { accountInputClass } from "./account-styles";

const addressFromStored = (stored: StoredAddress | null): AddressValue => ({
  street: stored?.street ?? stored?.address ?? "",
  provinceCode: stored?.province_code ?? null,
  provinceName: stored?.city ?? "",
  wardCode: stored?.ward_code ?? null,
  wardName: stored?.ward ?? "",
});

interface AccountAddressPanelProps {
  active: boolean;
  customer: TenantCustomer;
  onRefresh: () => Promise<void>;
  setMessage: (message: string) => void;
  setError: (error: string) => void;
}

export default function AccountAddressPanel({
  active,
  customer,
  onRefresh,
  setMessage,
  setError,
}: AccountAddressPanelProps) {
  const [saving, setSaving] = useState(false);

  const addressForm = useForm<CustomerAddressFormValues>({
    resolver: zodResolver(customerAddressFormSchema),
    defaultValues: {
      address: addressFromStored(customer.default_address as unknown as StoredAddress | null),
    },
    mode: "onTouched",
  });

  const address = useWatch({ control: addressForm.control, name: "address" });

  useEffect(() => {
    const stored = customer.default_address as unknown as StoredAddress | null;
    if (!stored) return;
    if (address.provinceCode && address.wardCode) return;

    let cancelled = false;
    void parseStoredAddress(stored).then((parsed) => {
      if (cancelled) return;
      addressForm.setValue("address", {
        street: parsed.street || address.street,
        provinceCode: parsed.provinceCode,
        provinceName: parsed.provinceName,
        wardCode: parsed.wardCode,
        wardName: parsed.wardName,
      });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customer.default_address, address.provinceCode, address.wardCode]);

  const handleAddressSave = addressForm.handleSubmit(async (values) => {
    setError("");
    setMessage("");
    setSaving(true);
    try {
      await customerApi.put("/customer/addresses", {
        address: {
          street: values.address.street.trim(),
          city: values.address.provinceName,
          ward: values.address.wardName,
          province_code: values.address.provinceCode,
          ward_code: values.address.wardCode,
        },
      });
      setMessage("Đã lưu địa chỉ giao hàng");
      await onRefresh();
    } catch (err: unknown) {
      console.error("customer address update failed", readApiError(err).status ?? "network");
      const mapped = mapLaravelErrors(readApiError(err).errors, CUSTOMER_ADDRESS_FIELD_MAP);
      mapped.fields.forEach((field) => {
        addressForm.setError(field.path as keyof CustomerAddressFormValues, {
          type: "server",
          message: field.message,
        });
      });
      setError(mapped.unmapped[0] || "Không thể lưu địa chỉ");
    } finally {
      setSaving(false);
    }
  });

  if (!active) {
    return null;
  }

  return (
    <form
      onSubmit={handleAddressSave}
      noValidate
      className="bg-tenant-surface rounded-lg border border-tenant-foreground/10 p-6 space-y-4"
    >
      <h2 className="font-semibold text-tenant-foreground">Địa chỉ giao hàng mặc định</h2>
      <Controller
        control={addressForm.control}
        name="address"
        render={({ field }) => (
          <AddressFields
            value={field.value}
            onChange={field.onChange}
            required
            storefront
            idPrefix="account-address"
            inputClassName={accountInputClass}
            labelClassName="block text-sm font-medium text-tenant-foreground mb-1"
            streetPlaceholder="Đường / số nhà"
            errors={{
              street: addressForm.formState.errors.address?.street?.message,
              province: addressForm.formState.errors.address?.provinceCode?.message,
              ward: addressForm.formState.errors.address?.wardCode?.message,
            }}
          />
        )}
      />
      <button
        type="submit"
        disabled={saving}
        className="rounded-md bg-tenant-primary px-4 py-2 text-sm font-semibold text-tenant-primary-foreground hover:opacity-90 disabled:opacity-50"
      >
        {saving ? "Đang lưu..." : "Lưu địa chỉ"}
      </button>
    </form>
  );
}
