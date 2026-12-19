"use client";

import type { FormEventHandler } from "react";
import type {
  FieldErrors,
  UseFormRegister,
  UseFormSetValue,
} from "react-hook-form";
import FormFieldError from "@/components/admin/FormFieldError";
import { ModalOverlay } from "@/components/ui/ModalOverlay";
import { Loader2, X } from "lucide-react";
import type { AttributeValueFormValues } from "@/lib/merchant-form-schema";
import type { Attribute } from "./types";

export default function AttributeValuesDialog({
  attribute,
  register,
  errors,
  colorCode,
  submitting,
  isPending,
  setValue,
  onSubmit,
  onDeleteValue,
  onClose,
}: {
  attribute: Attribute;
  register: UseFormRegister<AttributeValueFormValues>;
  errors: FieldErrors<AttributeValueFormValues>;
  colorCode: string | undefined;
  submitting: boolean;
  isPending: boolean;
  setValue: UseFormSetValue<AttributeValueFormValues>;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onDeleteValue: (valueId: number) => void;
  onClose: () => void;
}) {
  return (
    <ModalOverlay onClose={onClose} className="bg-[var(--app-overlay)]">
      <div className="bg-[var(--app-popover)] text-[var(--app-popover-foreground)] rounded-xl shadow-xl max-w-lg w-full p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--app-border)] pb-3">
          <div>
            <h2 className="text-lg font-bold text-[var(--app-card-foreground)]">
              Quản lý giá trị: {attribute.name}
            </h2>
            <p className="text-xs text-[var(--app-muted-foreground)]">
              Mã: {attribute.code}
            </p>
          </div>
          <button
            onClick={onClose}
            className="text-[var(--app-muted-foreground)] hover:text-[var(--app-muted-foreground)] p-1"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-2 max-h-56 overflow-y-auto">
          <span className="text-xs font-semibold uppercase text-[var(--app-muted-foreground)]">
            Các giá trị hiện có ({attribute.values?.length || 0})
          </span>
          <div className="flex flex-wrap gap-2">
            {attribute.values?.map((val) => (
              <div
                key={val.id}
                className="inline-flex items-center gap-2 px-3 py-1 bg-[var(--app-muted)] rounded-lg text-xs font-medium text-[var(--app-card-foreground)]"
              >
                {val.color_code && (
                  <span
                    className="w-3 h-3 rounded-full border border-[var(--app-input)]"
                    style={{ backgroundColor: val.color_code }}
                  />
                )}
                <span>{val.value}</span>
                {val.label && (
                  <span className="text-[var(--app-muted-foreground)]">
                    ({val.label})
                  </span>
                )}
                <button
                  onClick={() => onDeleteValue(val.id)}
                  disabled={isPending}
                  className="text-[var(--app-muted-foreground)] hover:text-[var(--app-danger)] ml-1"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>

        <form
          onSubmit={onSubmit}
          noValidate
          className="p-4 bg-[var(--app-muted)] rounded-lg border border-[var(--app-border)] space-y-3"
        >
          <h3 className="text-xs font-semibold uppercase text-[var(--app-card-foreground)]">
            Thêm giá trị mới
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="attribute-value"
                className="block text-xs text-[var(--app-muted-foreground)] mb-1"
              >
                Giá trị (Value) *
              </label>
              <input
                id="attribute-value"
                type="text"
                required
                aria-invalid={errors.value ? true : undefined}
                aria-describedby={
                  errors.value ? "attribute-value-error" : undefined
                }
                {...register("value")}
                placeholder="VD: XL, 256GB, Đỏ..."
                className="w-full px-2.5 py-1.5 text-xs border border-[var(--app-input)] rounded bg-[var(--app-card)] text-[var(--app-card-foreground)]"
              />
              <FormFieldError
                id="attribute-value-error"
                message={errors.value?.message}
              />
            </div>
            <div>
              <label
                htmlFor="attribute-value-label"
                className="block text-xs text-[var(--app-muted-foreground)] mb-1"
              >
                Nhãn (Label)
              </label>
              <input
                id="attribute-value-label"
                type="text"
                aria-invalid={errors.label ? true : undefined}
                aria-describedby={
                  errors.label ? "attribute-value-label-error" : undefined
                }
                {...register("label")}
                placeholder="VD: Extra Large..."
                className="w-full px-2.5 py-1.5 text-xs border border-[var(--app-input)] rounded bg-[var(--app-card)] text-[var(--app-card-foreground)]"
              />
              <FormFieldError
                id="attribute-value-label-error"
                message={errors.label?.message}
              />
            </div>
          </div>

          {attribute.type === "color" && (
            <div>
              <label
                htmlFor="attribute-value-color"
                className="block text-xs text-[var(--app-muted-foreground)] mb-1"
              >
                Mã màu Hex (Color Code)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  aria-label="Chọn màu"
                  value={colorCode || "#000000"}
                  onChange={(e) => setValue("color_code", e.target.value)}
                  className="h-8 w-12 border border-[var(--app-input)] rounded cursor-pointer"
                />
                <input
                  id="attribute-value-color"
                  type="text"
                  aria-invalid={errors.color_code ? true : undefined}
                  aria-describedby={
                    errors.color_code ? "attribute-value-color-error" : undefined
                  }
                  {...register("color_code")}
                  placeholder="#FF0000"
                  className="flex-1 px-2.5 py-1.5 text-xs border border-[var(--app-input)] rounded bg-[var(--app-card)] text-[var(--app-card-foreground)]"
                />
              </div>
              <FormFieldError
                id="attribute-value-color-error"
                message={errors.color_code?.message}
              />
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-1.5 text-xs font-semibold text-[var(--app-primary-foreground)] bg-[var(--app-primary)] hover:bg-[var(--app-primary-hover)] rounded transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Thêm giá trị
          </button>
        </form>

        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] rounded-lg transition-colors"
          >
            Đóng
          </button>
        </div>
      </div>
    </ModalOverlay>
  );
}
