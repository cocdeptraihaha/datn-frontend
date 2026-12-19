"use client";

import type { ChangeEventHandler } from "react";
import type { FieldErrors, UseFormRegisterReturn } from "react-hook-form";
import { ArrowRight } from "lucide-react";
import { AuthField, AuthHeading, inputClass } from "@/components/auth/auth-ui";
import type { CreateStoreFormValues } from "@/lib/auth-storefront-schema";
import { primaryButtonClass } from "./styles";

type StoreInfoStepProps = {
  errors: FieldErrors<CreateStoreFormValues>;
  storeNameField: Omit<UseFormRegisterReturn<"store_name">, "onChange">;
  domainField: Omit<UseFormRegisterReturn<"domain">, "onChange">;
  domainValue: string;
  domainSuffix: string;
  fullPreviewUrl: string;
  previewSlug: string;
  onStoreNameChange: ChangeEventHandler<HTMLInputElement>;
  onDomainChange: ChangeEventHandler<HTMLInputElement>;
  onContinue: () => void;
};

export default function StoreInfoStep({
  errors,
  storeNameField,
  domainField,
  domainValue,
  domainSuffix,
  fullPreviewUrl,
  previewSlug,
  onStoreNameChange,
  onDomainChange,
  onContinue,
}: StoreInfoStepProps) {
  return (
    <>
      <AuthHeading
        title="Thiết lập cửa hàng của bạn"
        subtitle="Chỉ cần vài giây để đưa sản phẩm của bạn lên internet."
      />
      <form
        className="mt-6 space-y-4"
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          onContinue();
        }}
      >
        <AuthField
          id="store_name"
          label="Tên cửa hàng"
          type="text"
          autoComplete="organization"
          required
          placeholder="Ví dụ: Giày Nam Cao Cấp"
          error={errors.store_name?.message}
          errorId="store-name-error"
          {...storeNameField}
          onChange={onStoreNameChange}
        />

        <div>
          <label
            htmlFor="domain"
            className="mb-1.5 block text-sm font-medium text-ml-ink"
          >
            Địa chỉ trang web (Tên miền phụ)
          </label>
          <div className="flex items-stretch">
            <input
              id="domain"
              type="text"
              required
              placeholder="giay-nam-cao-cap"
              aria-invalid={errors.domain ? true : undefined}
              aria-describedby={errors.domain ? "domain-error" : "domain-hint"}
              className={`${inputClass} rounded-r-none focus:relative focus:z-10`}
              {...domainField}
              onChange={onDomainChange}
            />
            <span className="inline-flex min-h-11 items-center rounded-r-lg border border-l-0 border-ml-hairline bg-ml-surface px-3.5 text-sm text-ml-steel sm:min-h-10">
              {domainSuffix}
            </span>
          </div>
          {errors.domain ? (
            <p
              id="domain-error"
              role="alert"
              className="mt-1.5 text-xs font-medium text-rose-600"
            >
              {errors.domain.message}
            </p>
          ) : (
            <p
              id="domain-hint"
              className="mt-1.5 text-[13px] leading-[1.4] text-ml-stone"
            >
              Tên miền phụ chỉ bao gồm chữ thường, số và dấu gạch ngang.
            </p>
          )}
        </div>

        <div className="rounded-xl border border-ml-hairline bg-ml-surface-soft px-4 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ml-steel">
            {domainValue.trim() ? "Địa chỉ cửa hàng" : "Ví dụ địa chỉ cửa hàng"}
          </p>
          <p className="mt-1 break-all font-mono text-[13px] text-ml-ink">
            {fullPreviewUrl}
          </p>
          <p className="mt-1 text-xs leading-[1.5] text-ml-slate">
            {previewSlug}.{domainSuffix.replace(/^\./, "")} · Bạn có thể đổi tên miền phụ
            trước khi tạo.
          </p>
        </div>

        <div className="flex justify-end pt-1">
          <button type="submit" className={primaryButtonClass}>
            Tiếp tục: Chọn giao diện
            <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
        </div>
      </form>
    </>
  );
}
