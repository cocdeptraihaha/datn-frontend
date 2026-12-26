"use client";

import { ModalOverlay } from "@/components/ui/ModalOverlay";
import FormFieldError from "@/components/admin/FormFieldError";
import { FolderTree, Loader2, UploadCloud, X } from "lucide-react";
import type { FieldErrors, UseFormRegister } from "react-hook-form";
import type { CategoryFormValues } from "@/lib/merchant-form-schema";
import type { Category } from "./types";

export default function CategoryFormDialog({
  editingId,
  categories,
  register,
  errors,
  parentId,
  imagePreview,
  imageBlockedReason,
  submitting,
  onSubmit,
  onClose,
  onImageChange,
  onRemoveImage,
}: {
  editingId: number | null;
  categories: Category[];
  register: UseFormRegister<CategoryFormValues>;
  errors: FieldErrors<CategoryFormValues>;
  parentId: string;
  imagePreview: string | null;
  imageBlockedReason?: string | null;
  submitting: boolean;
  onSubmit: React.FormEventHandler<HTMLFormElement>;
  onClose: () => void;
  onImageChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveImage: () => void;
}) {
  return (
    <ModalOverlay onClose={onClose} className="bg-[var(--app-overlay)]">
      <div className="bg-[var(--app-popover)] text-[var(--app-popover-foreground)] rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
        <h2 className="text-lg font-bold text-[var(--app-card-foreground)]">
          {editingId ? "Cập nhật danh mục" : "Thêm danh mục mới"}
        </h2>

        <form onSubmit={onSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="category-name"
              className="block text-xs font-semibold uppercase text-[var(--app-muted-foreground)] mb-1"
            >
              Tên danh mục *
            </label>
            <input
              id="category-name"
              type="text"
              required
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={errors.name ? "category-name-error" : undefined}
              {...register("name")}
              placeholder="Ví dụ: Áo Nam, Giày Thể Thao..."
              className="w-full px-3 py-2 text-sm border border-[var(--app-input)] rounded-lg focus:ring-2 focus:ring-[var(--app-focus)] focus:border-[var(--app-focus)] bg-[var(--app-card)] text-[var(--app-card-foreground)]"
            />
            <FormFieldError
              id="category-name-error"
              message={errors.name?.message}
            />
          </div>

          <div>
            <label
              htmlFor="category-slug"
              className="block text-xs font-semibold uppercase text-[var(--app-muted-foreground)] mb-1"
            >
              Đường dẫn (Slug)
            </label>
            <input
              id="category-slug"
              type="text"
              aria-invalid={errors.slug ? true : undefined}
              aria-describedby={
                errors.slug ? "category-slug-error" : undefined
              }
              {...register("slug")}
              placeholder="Tự động tạo nếu để trống"
              className="w-full px-3 py-2 text-sm border border-[var(--app-input)] rounded-lg focus:ring-2 focus:ring-[var(--app-focus)] focus:border-[var(--app-focus)] bg-[var(--app-card)] text-[var(--app-card-foreground)]"
            />
            <FormFieldError
              id="category-slug-error"
              message={errors.slug?.message}
            />
          </div>

          <div>
            <label
              htmlFor="category-parent"
              className="block text-xs font-semibold uppercase text-[var(--app-muted-foreground)] mb-1"
            >
              Danh mục cha (Tùy chọn)
            </label>
            <select
              id="category-parent"
              aria-invalid={errors.parent_id ? true : undefined}
              aria-describedby={
                errors.parent_id ? "category-parent-error" : undefined
              }
              {...register("parent_id")}
              className="w-full px-3 py-2 text-sm border border-[var(--app-input)] rounded-lg focus:ring-2 focus:ring-[var(--app-focus)] focus:border-[var(--app-focus)] bg-[var(--app-card)] text-[var(--app-card-foreground)]"
            >
              <option value="">Không có (Danh mục gốc)</option>
              {categories
                .filter((c) => c.id !== editingId)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
            </select>
            <FormFieldError
              id="category-parent-error"
              message={errors.parent_id?.message}
            />
          </div>

          {!parentId ? (
            <div>
              <label className="block text-xs font-semibold uppercase text-[var(--app-muted-foreground)] mb-1">
                Ảnh danh mục
              </label>
              <div className="flex items-center gap-3">
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)]">
                  {imagePreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={imagePreview}
                      alt="Ảnh danh mục"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <FolderTree className="h-7 w-7 text-[var(--app-muted-foreground)]" />
                  )}
                </div>
                <div className="flex flex-col gap-1">
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--app-input)] px-3 py-1.5 text-xs font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)]">
                    <UploadCloud className="h-3.5 w-3.5" />
                    Chọn ảnh
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      disabled={Boolean(imageBlockedReason) || submitting}
                      onChange={onImageChange}
                      className="hidden"
                    />
                  </label>
                  {imageBlockedReason ? <p className="text-xs text-[var(--app-muted-foreground)]">{imageBlockedReason}</p> : null}
                  {imagePreview ? (
                    <button
                      type="button"
                      onClick={onRemoveImage}
                      className="inline-flex items-center gap-1 text-xs text-[var(--app-muted-foreground)] hover:text-[var(--app-danger)]"
                    >
                      <X className="h-3.5 w-3.5" />
                      Bỏ ảnh
                    </button>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] rounded-lg transition-colors"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-sm font-medium text-[var(--app-primary-foreground)] bg-[var(--app-primary)] hover:bg-[var(--app-primary-hover)] rounded-lg transition-colors flex items-center gap-2 disabled:opacity-50"
            >
              {submitting && (
                <Loader2 className="h-4 w-4 animate-spin" />
              )}
              {editingId ? "Lưu thay đổi" : "Tạo danh mục"}
            </button>
          </div>
        </form>
      </div>
    </ModalOverlay>
  );
}
