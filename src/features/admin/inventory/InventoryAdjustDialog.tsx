"use client";

import type { FormEventHandler } from "react";
import { ModalOverlay } from "@/components/ui/ModalOverlay";
import FormFieldError from "@/components/admin/FormFieldError";
import { MinusSquare, PlusSquare, X } from "lucide-react";
import type { FieldErrors, UseFormRegister, UseFormSetValue } from "react-hook-form";
import {
  nullableNumberInput,
  type InventoryAdjustFormInput,
} from "@/lib/merchant-form-schema";
import type { InventoryLevel } from "./types";

export default function InventoryAdjustDialog({
  level,
  register,
  errors,
  adjustType,
  setValue,
  onSubmit,
  onClose,
  isAdjusting,
}: {
  level: InventoryLevel;
  register: UseFormRegister<InventoryAdjustFormInput>;
  errors: FieldErrors<InventoryAdjustFormInput>;
  adjustType: string | undefined;
  setValue: UseFormSetValue<InventoryAdjustFormInput>;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onClose: () => void;
  isAdjusting: boolean;
}) {
  return (
    <ModalOverlay
      onClose={onClose}
      className="bg-[var(--app-overlay)] backdrop-blur-sm"
    >
      <div className="bg-[var(--app-popover)] text-[var(--app-popover-foreground)] rounded-2xl max-w-md w-full p-6 shadow-2xl border border-[var(--app-border)] relative animate-in fade-in zoom-in-95 duration-150">
        <button
          onClick={onClose}
          className="absolute right-4 top-4 p-1.5 text-[var(--app-muted-foreground)] hover:text-[var(--app-muted-foreground)] rounded-lg hover:bg-[var(--app-muted)]"
        >
          <X className="h-5 w-5" />
        </button>

        <h3 className="text-xl font-bold text-[var(--app-card-foreground)] mb-2">
          Điều chỉnh tồn kho
        </h3>
        <p className="text-sm text-[var(--app-muted-foreground)] mb-6">
          {level.variant?.sku ?? `variant #${level.variant_id}`} tại{" "}
          <strong>
            {level.location?.name ?? `kho #${level.location_id}`}
          </strong>
        </p>

        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <div className="flex gap-2 p-1 bg-[var(--app-muted)] rounded-lg">
            <button
              type="button"
              onClick={() => setValue("type", "add")}
              className={`flex-1 py-2 text-sm font-semibold rounded-md flex items-center justify-center gap-2 transition-colors ${
                adjustType === "add"
                  ? "bg-[var(--app-card)] text-[var(--app-accent-foreground)] shadow-sm"
                  : "text-[var(--app-muted-foreground)] hover:text-[var(--app-card-foreground)]"
              }`}
            >
              <PlusSquare className="h-4 w-4" /> Cộng (+)
            </button>
            <button
              type="button"
              onClick={() => setValue("type", "subtract")}
              className={`flex-1 py-2 text-sm font-semibold rounded-md flex items-center justify-center gap-2 transition-colors ${
                adjustType === "subtract"
                  ? "bg-[var(--app-card)] text-[var(--app-danger)] shadow-sm"
                  : "text-[var(--app-muted-foreground)] hover:text-[var(--app-card-foreground)]"
              }`}
            >
              <MinusSquare className="h-4 w-4" /> Trừ (-)
            </button>
          </div>

          <div>
            <label
              htmlFor="inventory-adjust-qty"
              className="block text-xs font-bold uppercase tracking-wider text-[var(--app-muted-foreground)] mb-2"
            >
              Số lượng
            </label>
            <input
              id="inventory-adjust-qty"
              type="number"
              min="1"
              required
              aria-invalid={errors.qty ? true : undefined}
              aria-describedby={
                errors.qty ? "inventory-adjust-qty-error" : undefined
              }
              {...register("qty", { setValueAs: nullableNumberInput })}
              placeholder="Nhập số lượng..."
              className="w-full px-4 py-2.5 bg-[var(--app-muted)] border border-[var(--app-border)] rounded-lg text-[var(--app-card-foreground)] font-medium focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] focus:border-[var(--app-focus)]"
            />
            <FormFieldError
              id="inventory-adjust-qty-error"
              message={errors.qty?.message}
              className="mt-1 text-xs text-[var(--app-danger)]"
            />
          </div>

          <div className="pt-2 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2.5 bg-[var(--app-muted)] hover:bg-[var(--app-border)] text-[var(--app-card-foreground)] rounded-lg text-sm font-semibold transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={isAdjusting}
              className="flex-1 px-4 py-2.5 bg-[var(--app-primary)] hover:bg-[var(--app-primary-hover)] text-[var(--app-primary-foreground)] rounded-lg text-sm font-semibold shadow-sm transition-colors flex items-center justify-center disabled:opacity-70"
            >
              {isAdjusting ? "Đang xử lý..." : "Xác nhận"}
            </button>
          </div>
        </form>
      </div>
    </ModalOverlay>
  );
}
