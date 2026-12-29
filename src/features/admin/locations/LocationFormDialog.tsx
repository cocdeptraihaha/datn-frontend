"use client";

import type { FormEventHandler } from "react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import AddressFields from "@/components/address/AddressFields";
import FormFieldError from "@/components/admin/FormFieldError";
import { ModalOverlay } from "@/components/ui/ModalOverlay";
import { X } from "lucide-react";
import type { LocationFormInput } from "@/lib/merchant-form-schema";
import type { AddressValue } from "@/lib/provinces";
import type { Location } from "./types";

export default function LocationFormDialog({
  register,
  errors,
  addressValue,
  onAddressChange,
  onSubmit,
  onClose,
  isSubmitting,
  editingLocation,
}: {
  register: UseFormRegister<LocationFormInput>;
  errors: FieldErrors<LocationFormInput>;
  addressValue: AddressValue;
  onAddressChange: (next: AddressValue) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onClose: () => void;
  isSubmitting: boolean;
  editingLocation?: Location | null;
}) {
  return (
    <ModalOverlay
      onClose={onClose}
      className="bg-[var(--app-overlay)] backdrop-blur-sm"
    >
      <div className="w-full max-w-md overflow-hidden rounded-xl bg-[var(--app-popover)] text-[var(--app-popover-foreground)] shadow-xl">
        <div className="flex items-center justify-between border-b border-[var(--app-border)] p-6">
          <h2 className="text-xl font-bold text-[var(--app-card-foreground)]">
            {editingLocation ? "Cập nhật địa chỉ kho" : "Thêm kho hàng"}
          </h2>
          <button
            onClick={onClose}
            className="text-[var(--app-muted-foreground)] hover:text-[var(--app-card-foreground)]"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={onSubmit} noValidate className="p-6">
          <div className="space-y-4">
            <div>
              <label
                htmlFor="location-code"
                className="mb-1 block text-sm font-medium text-[var(--app-card-foreground)]"
              >
                Mã kho
              </label>
              <input
                id="location-code"
                type="text"
                required
                aria-invalid={errors.code ? true : undefined}
                aria-describedby={
                  errors.code ? "location-code-error" : undefined
                }
                readOnly={!!editingLocation}
                {...register("code")}
                className="w-full rounded-lg border border-[var(--app-input)] px-4 py-2 text-[var(--app-card-foreground)] outline-none transition-colors focus:border-[var(--app-focus)] focus:ring-2 focus:ring-[var(--app-focus)]"
                placeholder="VD: WH01"
              />
              <FormFieldError
                id="location-code-error"
                message={errors.code?.message}
              />
            </div>

            <div>
              <label
                htmlFor="location-name"
                className="mb-1 block text-sm font-medium text-[var(--app-card-foreground)]"
              >
                Tên kho
              </label>
              <input
                id="location-name"
                type="text"
                required
                aria-invalid={errors.name ? true : undefined}
                aria-describedby={
                  errors.name ? "location-name-error" : undefined
                }
                readOnly={!!editingLocation}
                {...register("name")}
                className="w-full rounded-lg border border-[var(--app-input)] px-4 py-2 text-[var(--app-card-foreground)] outline-none transition-colors focus:border-[var(--app-focus)] focus:ring-2 focus:ring-[var(--app-focus)]"
                placeholder="VD: Kho chính"
              />
              <FormFieldError
                id="location-name-error"
                message={errors.name?.message}
              />
            </div>

            {editingLocation && (
              <p className="text-sm text-[var(--app-muted-foreground)]">
                Địa chỉ hiện tại: {editingLocation.address?.trim() || "Chưa cập nhật"}
              </p>
            )}

            <AddressFields
              value={addressValue}
              onChange={onAddressChange}
              idPrefix="location-address"
              required
              showStreet
              streetPlaceholder={editingLocation ? "Số nhà, tên đường hoặc địa điểm nhận hàng" : "Số nhà, tên đường (không bắt buộc)"}
              inputClassName="w-full rounded-lg border border-[var(--app-input)] px-4 py-2 text-[var(--app-card-foreground)] outline-none transition-colors focus:border-[var(--app-focus)] focus:ring-2 focus:ring-[var(--app-focus)]"
              labelClassName="mb-1 block text-sm font-medium text-[var(--app-card-foreground)]"
              errors={{
                street: errors.street?.message,
                province: errors.province_code?.message,
                ward: errors.ward_code?.message,
              }}
            />
          </div>

          <div className="mt-8 flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg px-4 py-2 text-[var(--app-card-foreground)] transition-colors hover:bg-[var(--app-muted)]"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded-lg bg-[var(--app-primary)] px-4 py-2 text-[var(--app-primary-foreground)] transition-colors hover:bg-[var(--app-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isSubmitting ? "Đang lưu..." : editingLocation ? "Lưu địa chỉ" : "Lưu kho"}
            </button>
          </div>
        </form>
      </div>
    </ModalOverlay>
  );
}
