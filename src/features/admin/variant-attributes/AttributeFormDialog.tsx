"use client";

import { useEffect, type FormEventHandler } from "react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import FormFieldError from "@/components/admin/FormFieldError";
import { ModalOverlay } from "@/components/ui/ModalOverlay";
import { Loader2 } from "lucide-react";
import type { AttributeFormValues } from "@/lib/merchant-form-schema";

export default function AttributeFormDialog({
  editingId,
  register,
  errors,
  submitting,
  onSubmit,
  onClose,
}: {
  editingId: number | null;
  register: UseFormRegister<AttributeFormValues>;
  errors: FieldErrors<AttributeFormValues>;
  submitting: boolean;
  onSubmit: FormEventHandler<HTMLFormElement>;
  onClose: () => void;
}) {
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || submitting) return;
      event.preventDefault();
      onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose, submitting]);

  return (
    <ModalOverlay onClose={onClose} className="bg-[var(--app-overlay)]">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="attribute-form-title"
        className="bg-[var(--app-popover)] text-[var(--app-popover-foreground)] rounded-xl shadow-xl max-w-md w-full p-6 space-y-4"
      >
        <h2
          id="attribute-form-title"
          className="text-lg font-bold text-[var(--app-card-foreground)]"
        >
          {editingId ? "Cập nhật thuộc tính" : "Thêm thuộc tính mới"}
        </h2>

        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="attribute-name"
              className="block text-xs font-semibold uppercase text-[var(--app-muted-foreground)] mb-1"
            >
              Tên hiển thị *
            </label>
            <input
              id="attribute-name"
              type="text"
              required
              disabled={submitting}
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={
                errors.name ? "attribute-name-error" : undefined
              }
              {...register("name")}
              placeholder="Ví dụ: Kích cỡ, Màu sắc, Dung lượng..."
              className="w-full px-3 py-2 text-sm border border-[var(--app-input)] rounded-lg focus:ring-2 focus:ring-[var(--app-focus)] focus:border-[var(--app-focus)] bg-[var(--app-card)] text-[var(--app-card-foreground)] disabled:opacity-60"
            />
            <FormFieldError
              id="attribute-name-error"
              message={errors.name?.message}
            />
          </div>

          <div>
            <label
              htmlFor="attribute-code"
              className="block text-xs font-semibold uppercase text-[var(--app-muted-foreground)] mb-1"
            >
              Mã Code định danh *
            </label>
            <input
              id="attribute-code"
              type="text"
              required
              disabled={submitting}
              aria-invalid={errors.code ? true : undefined}
              aria-describedby={
                errors.code ? "attribute-code-error" : undefined
              }
              {...register("code")}
              placeholder="Ví dụ: size, color, storage, ram..."
              className="w-full px-3 py-2 text-sm border border-[var(--app-input)] rounded-lg focus:ring-2 focus:ring-[var(--app-focus)] focus:border-[var(--app-focus)] bg-[var(--app-card)] text-[var(--app-card-foreground)] disabled:opacity-60"
            />
            <FormFieldError
              id="attribute-code-error"
              message={errors.code?.message}
            />
          </div>

          <div>
            <label
              htmlFor="attribute-type"
              className="block text-xs font-semibold uppercase text-[var(--app-muted-foreground)] mb-1"
            >
              Loại thuộc tính
            </label>
            <select
              id="attribute-type"
              disabled={submitting}
              aria-invalid={errors.type ? true : undefined}
              aria-describedby={
                errors.type ? "attribute-type-error" : undefined
              }
              {...register("type")}
              className="w-full px-3 py-2 text-sm border border-[var(--app-input)] rounded-lg focus:ring-2 focus:ring-[var(--app-focus)] focus:border-[var(--app-focus)] bg-[var(--app-card)] text-[var(--app-card-foreground)] disabled:opacity-60"
            >
              <option value="select">
                Dropdown / Danh sách lựa chọn (select)
              </option>
              <option value="color">Mã màu (color)</option>
              <option value="text">Văn bản (text)</option>
              <option value="number">Số lượng / Kích thước (number)</option>
            </select>
            <FormFieldError
              id="attribute-type-error"
              message={errors.type?.message}
            />
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] rounded-lg transition-colors disabled:opacity-50"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-[var(--app-primary-foreground)] bg-[var(--app-primary)] hover:bg-[var(--app-primary-hover)] rounded-lg transition-colors flex items-center gap-2 disabled:opacity-50"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {editingId ? "Lưu thay đổi" : "Tạo thuộc tính"}
            </button>
          </div>
        </form>
      </div>
    </ModalOverlay>
  );
}
