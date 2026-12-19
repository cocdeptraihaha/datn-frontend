"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import customerApi from "@/lib/customerApi";
import type { TenantCustomer } from "@/components/storefront/CustomerAuthProvider";
import {
  CUSTOMER_PROFILE_FIELD_MAP,
  customerProfileSchema,
  mapLaravelErrors,
  readApiError,
  type CustomerProfileFormValues,
} from "@/lib/auth-storefront-schema";
import { accountInputClass } from "./account-styles";

interface AccountProfilePanelProps {
  active: boolean;
  customer: TenantCustomer;
  email?: string | null;
  onRefresh: () => Promise<void>;
  setMessage: (message: string) => void;
  setError: (error: string) => void;
}

export default function AccountProfilePanel({
  active,
  customer,
  email,
  onRefresh,
  setMessage,
  setError,
}: AccountProfilePanelProps) {
  const [saving, setSaving] = useState(false);

  const profileForm = useForm<CustomerProfileFormValues>({
    resolver: zodResolver(customerProfileSchema),
    defaultValues: {
      name: customer.name ?? "",
      gender: (customer.gender as CustomerProfileFormValues["gender"]) ?? "",
    },
    mode: "onTouched",
  });

  const handleProfileSave = profileForm.handleSubmit(async (values) => {
    setSaving(true);
    setError("");
    setMessage("");
    try {
      await customerApi.put("/customer/profile", {
        name: values.name.trim(),
        gender: values.gender || null,
      });
      setMessage("Đã cập nhật hồ sơ");
      await onRefresh();
    } catch (err: unknown) {
      console.error("customer profile update failed", readApiError(err).status ?? "network");
      const mapped = mapLaravelErrors(readApiError(err).errors, CUSTOMER_PROFILE_FIELD_MAP);
      mapped.fields.forEach((field) => {
        profileForm.setError(field.path as keyof CustomerProfileFormValues, {
          type: "server",
          message: field.message,
        });
      });
      setError(mapped.unmapped[0] || "Không thể cập nhật hồ sơ");
    } finally {
      setSaving(false);
    }
  });

  if (!active) {
    return null;
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleProfileSave}
        noValidate
        className="bg-tenant-surface rounded-lg border border-tenant-foreground/10 p-6 space-y-4"
      >
        <h2 className="font-semibold text-tenant-foreground">Hồ sơ</h2>
        <div>
          <label htmlFor="account-profile-name" className="block text-sm font-medium text-tenant-foreground mb-1">
            Họ tên
          </label>
          <input
            id="account-profile-name"
            aria-invalid={profileForm.formState.errors.name ? true : undefined}
            aria-describedby={
              profileForm.formState.errors.name ? "account-profile-name-error" : undefined
            }
            className={accountInputClass}
            {...profileForm.register("name")}
          />
          {profileForm.formState.errors.name ? (
            <p id="account-profile-name-error" role="alert" className="mt-1 text-xs text-rose-600">
              {profileForm.formState.errors.name.message}
            </p>
          ) : null}
        </div>
        <div>
          <label className="block text-sm font-medium text-tenant-foreground mb-1">Email</label>
          <input readOnly value={email ?? ""} className={accountInputClass} />
        </div>
        <div>
          <label htmlFor="account-profile-gender" className="block text-sm font-medium text-tenant-foreground mb-1">
            Giới tính
          </label>
          <select id="account-profile-gender" className={accountInputClass} {...profileForm.register("gender")}>
            <option value="">Không chọn</option>
            <option value="male">Nam</option>
            <option value="female">Nữ</option>
            <option value="other">Khác</option>
          </select>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="rounded-md bg-tenant-primary px-4 py-2 text-sm font-semibold text-tenant-primary-foreground hover:opacity-90 disabled:opacity-50"
        >
          {saving ? "Đang lưu..." : "Cập nhật hồ sơ"}
        </button>
      </form>
    </div>
  );
}
