"use client";

import type { FieldErrors, UseFormRegister } from "react-hook-form";
import AddressFields from "@/components/address/AddressFields";
import CheckoutTextField from "./CheckoutTextField";
import type { CheckoutFormValues } from "@/lib/auth-storefront-schema";
import type { CheckoutAddressErrors } from "@/lib/form-validation";
import type { AddressValue } from "@/lib/provinces";
import type { SavedCustomerAddress } from "@/lib/customer-addresses";

type ShippingSectionProps = {
  register: UseFormRegister<CheckoutFormValues>;
  errors: FieldErrors<CheckoutFormValues>;
  addressValue: AddressValue;
  onAddressChange: (value: AddressValue) => void;
  addressErrors: CheckoutAddressErrors;
  signedIn?: boolean;
  savedAddresses?: SavedCustomerAddress[];
  selectedSavedAddressId?: string;
  onSelectSavedAddress?: (id: string) => void;
  saveAddressOnSuccess?: boolean;
  onSaveAddressOnSuccessChange?: (checked: boolean) => void;
};

export default function ShippingSection({
  register,
  errors,
  addressValue,
  onAddressChange,
  addressErrors,
  signedIn = false,
  savedAddresses = [],
  selectedSavedAddressId = "",
  onSelectSavedAddress,
  saveAddressOnSuccess = false,
  onSaveAddressOnSuccessChange,
}: ShippingSectionProps) {
  return (
    <div className="bg-tenant-surface rounded-3xl border border-tenant-foreground/10 shadow-sm p-6 sm:p-8 max-sm:p-4 space-y-4 max-sm:space-y-5">
      <h2 className="text-lg font-bold text-tenant-foreground">
        1. Thông tin giao hàng
      </h2>

      {signedIn && savedAddresses.length > 0 ? (
        <div className="space-y-1.5">
          <label
            htmlFor="checkout-saved-address"
            className="text-xs font-semibold text-tenant-foreground max-sm:text-sm"
          >
            Chọn địa chỉ đã lưu
          </label>
          <select
            id="checkout-saved-address"
            value={selectedSavedAddressId}
            onChange={(event) => onSelectSavedAddress?.(event.target.value)}
            className="w-full px-4 py-2.5 max-sm:min-h-12 max-sm:text-base text-sm bg-tenant-background rounded-xl border border-tenant-foreground/10 text-tenant-foreground focus:bg-tenant-surface focus:border-tenant-primary outline-none focus:ring-2 focus:ring-tenant-primary/20"
          >
            {savedAddresses.map((item) => (
              <option key={item.id} value={item.id}>
                {item.name} - {item.phone} - {[item.street, item.ward, item.city].filter(Boolean).join(", ")}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-sm:gap-5">
        <CheckoutTextField
          id="checkout-name"
          label="Họ và tên"
          type="text"
          autoComplete="name"
          placeholder="Nguyễn Văn A"
          required
          registration={register("name")}
          error={errors.name?.message}
        />

        <CheckoutTextField
          id="checkout-phone"
          label="Số điện thoại"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          placeholder="0912345678"
          required
          registration={register("phone")}
          error={errors.phone?.message}
        />

        <CheckoutTextField
          id="checkout-email"
          label="Email (để nhận hóa đơn)"
          type="email"
          autoComplete="email"
          placeholder="example@gmail.com"
          required
          registration={register("email")}
          error={errors.email?.message}
          wrapperClassName="sm:col-span-2 space-y-1.5"
        />

        <div className="sm:col-span-2">
          <AddressFields
            value={addressValue}
            onChange={onAddressChange}
            required
            storefront
            streetPlaceholder="Số nhà, tên đường..."
            errors={addressErrors}
          />
        </div>

        {signedIn ? (
          <label className="sm:col-span-2 flex items-start gap-2 text-sm text-tenant-foreground max-sm:text-base">
            <input
              type="checkbox"
              checked={saveAddressOnSuccess}
              onChange={(event) => onSaveAddressOnSuccessChange?.(event.target.checked)}
              className="mt-0.5 accent-tenant-primary"
            />
            Lưu địa chỉ này vào sổ địa chỉ khi đặt hàng thành công
          </label>
        ) : null}

        <div className="sm:col-span-2 space-y-1.5">
          <label
            htmlFor="checkout-notes"
            className="text-xs font-semibold text-tenant-foreground max-sm:text-sm"
          >
            Ghi chú đơn hàng
          </label>
          <textarea
            id="checkout-notes"
            rows={2}
            placeholder="Giao hàng trong giờ hành chính..."
            aria-invalid={errors.notes ? true : undefined}
            aria-describedby={errors.notes ? "checkout-notes-error" : undefined}
            className="w-full px-4 py-2 max-sm:py-3 max-sm:text-base text-sm bg-tenant-background rounded-xl border border-tenant-foreground/10 text-tenant-foreground placeholder:text-tenant-foreground/50 focus:bg-tenant-surface focus:border-tenant-primary outline-none focus:ring-2 focus:ring-tenant-primary/20"
            {...register("notes")}
          />
          {errors.notes ? (
            <p
              id="checkout-notes-error"
              role="alert"
              className="text-xs text-rose-600 max-sm:text-sm"
            >
              {errors.notes.message}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
