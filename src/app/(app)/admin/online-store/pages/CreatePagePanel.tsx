"use client";

import type { FormEvent } from "react";
import Link from "next/link";
import { Loader2, Plus } from "lucide-react";

type CreatePagePanelProps = {
  customSlug: string;
  customTitle: string;
  customType: "content" | "policy";
  createError: string | null;
  creatingCustom: boolean;
  createdSlug: string | null;
  onSlugChange: (value: string) => void;
  onTitleChange: (value: string) => void;
  onTypeChange: (value: "content" | "policy") => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onClose: () => void;
};

export default function CreatePagePanel({
  customSlug,
  customTitle,
  customType,
  createError,
  creatingCustom,
  createdSlug,
  onSlugChange,
  onTitleChange,
  onTypeChange,
  onSubmit,
  onClose,
}: CreatePagePanelProps) {
  return (
    <section aria-label="Tạo trang nội dung mới" className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-5">
      <h2 className="text-base font-semibold text-[var(--app-card-foreground)]">Trang nội dung mới</h2>
      <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
        Trang mới bắt đầu với bản nháp trống và có thể mở trong trình soạn thảo Puck.
      </p>
      <form onSubmit={onSubmit} className="mt-4 grid gap-3 sm:grid-cols-3" noValidate>
        <label className="text-xs font-medium text-[var(--app-muted-foreground)]">
          Đường dẫn (slug)
          <input
            type="text"
            value={customSlug}
            onChange={(event) => onSlugChange(event.target.value)}
            placeholder="vi-du-gioi-thieu"
            className="mt-1 w-full rounded-lg border border-[var(--app-input)] px-3 py-2 text-sm text-[var(--app-card-foreground)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
          />
        </label>
        <label className="text-xs font-medium text-[var(--app-muted-foreground)]">
          Tiêu đề
          <input
            type="text"
            value={customTitle}
            onChange={(event) => onTitleChange(event.target.value)}
            placeholder="Giới thiệu cửa hàng"
            className="mt-1 w-full rounded-lg border border-[var(--app-input)] px-3 py-2 text-sm text-[var(--app-card-foreground)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
          />
        </label>
        <label className="text-xs font-medium text-[var(--app-muted-foreground)]">
          Loại trang
          <select
            value={customType}
            onChange={(event) => onTypeChange(event.target.value as "content" | "policy")}
            className="mt-1 w-full rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
          >
            <option value="content">Nội dung</option>
            <option value="policy">Chính sách</option>
          </select>
        </label>
        <div className="flex items-center gap-2 sm:col-span-3">
          <button
            type="submit"
            disabled={creatingCustom}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--app-primary)] px-3 py-2 text-sm font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
          >
            {creatingCustom ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Tạo trang
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)]"
          >
            Hủy
          </button>
        </div>
      </form>
      {createError ? (
        <p role="alert" className="mt-3 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-2 text-xs text-[var(--app-danger)]">
          {createError}
        </p>
      ) : null}
      {createdSlug ? (
        <p className="mt-3 flex items-center gap-2 rounded-lg border border-[color:color-mix(in_oklab,var(--app-accent-foreground)_25%,transparent)] bg-[var(--app-accent)] px-3 py-2 text-xs text-[var(--app-accent-foreground)]">
          Đã tạo trang <span className="font-mono">/{createdSlug}</span>.
          <Link
            href={`/admin/online-store/pages/${createdSlug}`}
            className="font-semibold underline"
          >
            Mở trình chỉnh sửa
          </Link>
        </p>
      ) : null}
    </section>
  );
}
