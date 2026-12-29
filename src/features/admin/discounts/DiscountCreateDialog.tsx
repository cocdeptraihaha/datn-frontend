"use client";

import type { FormEventHandler } from "react";
import { Controller, type Control, type FieldErrors, type UseFormRegister } from "react-hook-form";
import { Plus } from "lucide-react";
import FormFieldError from "@/components/admin/FormFieldError";
import { DatePicker } from "@/components/ui/date-picker";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  nullableNumberInput,
  type DiscountFormInput,
} from "@/lib/merchant-form-schema";

export default function DiscountCreateDialog({
  open,
  onOpenChange,
  saving,
  register,
  control,
  errors,
  onDateInvalidChange,
  onSubmit,
  onCancel,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  saving: boolean;
  register: UseFormRegister<DiscountFormInput>;
  control: Control<DiscountFormInput>;
  errors: FieldErrors<DiscountFormInput>;
  onDateInvalidChange: (field: "startDate" | "endDate", invalid: boolean) => void;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onCancel: () => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!saving) onOpenChange(nextOpen);
      }}
    >
      <DialogTrigger asChild>
        <Button>
          <Plus className="mr-2 h-4 w-4" /> Tạo mã giảm giá
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[600px]">
        <form onSubmit={onSubmit} noValidate>
          <DialogHeader>
            <DialogTitle>Tạo mã giảm giá mới</DialogTitle>
            <DialogDescription>
              Thiết lập mã khuyến mãi mới để áp dụng cho đơn hàng.
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="discount-code" className="text-sm font-medium">
                  Mã code
                </label>
                <Input
                  id="discount-code"
                  placeholder="VD: SUMMER2024"
                  aria-invalid={errors.code ? true : undefined}
                  aria-describedby={
                    errors.code ? "discount-code-error" : undefined
                  }
                  {...register("code")}
                />
                <FormFieldError
                  id="discount-code-error"
                  message={errors.code?.message}
                />
              </div>
              <div className="space-y-2">
                <label htmlFor="discount-type" className="text-sm font-medium">
                  Loại giảm giá
                </label>
                <select
                  id="discount-type"
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2"
                  {...register("type")}
                >
                  <option value="percentage">Phần trăm (%)</option>
                  <option value="fixed">Tiền mặt (VND)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label htmlFor="discount-value" className="text-sm font-medium">
                  Mức giảm
                </label>
                <Input
                  id="discount-value"
                  type="number"
                  step="0.01"
                  placeholder="VD: 10 hoặc 50000"
                  aria-invalid={errors.value ? true : undefined}
                  aria-describedby={
                    errors.value ? "discount-value-error" : undefined
                  }
                  {...register("value", { setValueAs: nullableNumberInput })}
                />
                <FormFieldError
                  id="discount-value-error"
                  message={errors.value?.message}
                />
              </div>
              <div className="space-y-2">
                <label
                  htmlFor="discount-min-order"
                  className="text-sm font-medium"
                >
                  Đơn hàng tối thiểu (VND)
                </label>
                <Input
                  id="discount-min-order"
                  type="number"
                  step="0.01"
                  placeholder="VD: 200000"
                  aria-invalid={errors.minOrderValue ? true : undefined}
                  aria-describedby={
                    errors.minOrderValue
                      ? "discount-min-order-error"
                      : undefined
                  }
                  {...register("minOrderValue", {
                    setValueAs: nullableNumberInput,
                  })}
                />
                <FormFieldError
                  id="discount-min-order-error"
                  message={errors.minOrderValue?.message}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <label
                  htmlFor="discount-start-date"
                  className="text-sm font-medium"
                >
                  Ngày bắt đầu
                </label>
                <Controller
                  control={control}
                  name="startDate"
                  render={({ field, fieldState }) => (
                    <DatePicker
                      id="discount-start-date"
                      name={field.name}
                      mode="date"
                      value={field.value ?? ""}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      error={fieldState.error?.message}
                      errorId="discount-start-date-error"
                      placeholder="dd/mm/yyyy"
                      onInvalidChange={(invalid) =>
                        onDateInvalidChange("startDate", invalid)
                      }
                    />
                  )}
                />
              </div>
              <div className="space-y-2">
                <label
                  htmlFor="discount-end-date"
                  className="text-sm font-medium"
                >
                  Ngày kết thúc
                </label>
                <Controller
                  control={control}
                  name="endDate"
                  render={({ field, fieldState }) => (
                    <DatePicker
                      id="discount-end-date"
                      name={field.name}
                      mode="date"
                      value={field.value ?? ""}
                      onChange={field.onChange}
                      onBlur={field.onBlur}
                      error={fieldState.error?.message}
                      errorId="discount-end-date-error"
                      placeholder="dd/mm/yyyy"
                      onInvalidChange={(invalid) =>
                        onDateInvalidChange("endDate", invalid)
                      }
                    />
                  )}
                />
              </div>
            </div>

            <div className="space-y-2">
              <label
                htmlFor="discount-usage-limit"
                className="text-sm font-medium"
              >
                Giới hạn số lần sử dụng (để trống nếu không giới hạn)
              </label>
              <Input
                id="discount-usage-limit"
                type="number"
                step="1"
                placeholder="VD: 100"
                aria-invalid={errors.usageLimit ? true : undefined}
                aria-describedby={
                  errors.usageLimit
                    ? "discount-usage-limit-error"
                    : undefined
                }
                {...register("usageLimit", { setValueAs: nullableNumberInput })}
              />
              <FormFieldError
                id="discount-usage-limit-error"
                message={errors.usageLimit?.message}
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="discount-usage-limit-per-customer" className="text-sm font-medium">
                Giới hạn lượt sử dụng mỗi khách
              </label>
              <Input
                id="discount-usage-limit-per-customer"
                type="number"
                step="1"
                min="1"
                placeholder="VD: 1"
                aria-invalid={errors.usageLimitPerCustomer ? true : undefined}
                aria-describedby="discount-usage-limit-per-customer-error discount-customer-limit-help"
                {...register("usageLimitPerCustomer", { setValueAs: nullableNumberInput })}
              />
              <p id="discount-customer-limit-help" className="text-xs text-muted-foreground">
                Có giới hạn: tính theo email hoặc số điện thoại của khách. Để trống: không giới hạn theo khách.
              </p>
              <FormFieldError
                id="discount-usage-limit-per-customer-error"
                message={errors.usageLimitPerCustomer?.message}
              />
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onCancel}>
              Hủy
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Đang lưu..." : "Lưu mã giảm giá"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
