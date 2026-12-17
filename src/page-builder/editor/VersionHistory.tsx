"use client";

import { History, Loader2, RefreshCw, RotateCcw, X } from "lucide-react";
import type { SitePageVersion } from "@/page-builder/types";

const formatDate = (value: string | null): string => {
  if (!value) {
    return "Không rõ thời gian";
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }
  return date.toLocaleString("vi-VN");
};

export default function VersionHistory({
  versions,
  loading,
  error,
  publishedVersion,
  restoringVersion,
  onRestore,
  onRefresh,
  onClose,
}: {
  versions: SitePageVersion[];
  loading: boolean;
  error: string | null;
  publishedVersion?: number | null;
  restoringVersion: number | null;
  onRestore: (version: number) => void;
  onRefresh: () => void;
  onClose: () => void;
}) {
  return (
    <section
      aria-label="Lịch sử xuất bản"
      className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 text-[var(--app-card-foreground)] shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--app-card-foreground)]">
            <History className="h-4 w-4 text-[var(--app-primary)]" />
            Lịch sử xuất bản
          </h2>
          <p className="mt-0.5 text-xs text-[var(--app-muted-foreground)]">
            Khôi phục một bản đã xuất bản vào bản nháp. Storefront chỉ đổi sau khi bạn xuất bản lại.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            aria-label="Làm mới lịch sử"
            className="rounded-lg border border-[var(--app-border)] p-1.5 text-[var(--app-muted-foreground)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng lịch sử"
            className="rounded-lg border border-[var(--app-border)] p-1.5 text-[var(--app-muted-foreground)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-2 text-xs text-[var(--app-danger)]"
        >
          {error}
        </p>
      ) : null}

      <div className="mt-3">
        {loading ? (
          <div className="flex items-center gap-2 py-3 text-xs text-[var(--app-muted-foreground)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            Đang tải lịch sử...
          </div>
        ) : versions.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[var(--app-border)] bg-[var(--app-muted)] px-3 py-4 text-sm text-[var(--app-muted-foreground)]">
            Chưa có bản xuất bản nào.
          </p>
        ) : (
          <ul className="divide-y divide-[var(--app-border)]">
            {[...versions]
              .sort((a, b) => b.version - a.version)
              .map((entry) => {
                const restoring = restoringVersion === entry.version;
                return (
                  <li key={entry.version} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div>
                      <p className="text-sm font-semibold text-[var(--app-card-foreground)]">
                        Bản xuất bản #{entry.version}
                        {publishedVersion === entry.version ? (
                          <span className="ml-2 rounded-full border border-[var(--app-success-border)] bg-[var(--app-success-bg)] px-2 py-0.5 text-[11px] font-medium text-[var(--app-success)]">
                            Đang xuất bản
                          </span>
                        ) : null}
                      </p>
                      <p className="text-xs text-[var(--app-muted-foreground)]">{formatDate(entry.published_at)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRestore(entry.version)}
                      disabled={restoringVersion !== null}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-1.5 text-xs font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {restoring ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <RotateCcw className="h-3.5 w-3.5" />
                      )}
                      Khôi phục thành nháp
                    </button>
                  </li>
                );
              })}
          </ul>
        )}
      </div>
    </section>
  );
}
