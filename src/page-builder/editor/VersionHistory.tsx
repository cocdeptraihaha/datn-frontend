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
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <History className="h-4 w-4 text-emerald-600" />
            Lịch sử xuất bản
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Khôi phục một bản đã xuất bản vào bản nháp. Storefront chỉ đổi sau khi bạn xuất bản lại.
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onRefresh}
            disabled={loading}
            aria-label="Làm mới lịch sử"
            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng lịch sử"
            className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {error ? (
        <p role="alert" className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
          {error}
        </p>
      ) : null}

      <div className="mt-3">
        {loading ? (
          <div className="flex items-center gap-2 py-3 text-xs text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Đang tải lịch sử...
          </div>
        ) : versions.length === 0 ? (
          <p className="rounded-lg border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-sm text-slate-500">
            Chưa có bản xuất bản nào.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {[...versions]
              .sort((a, b) => b.version - a.version)
              .map((entry) => {
                const restoring = restoringVersion === entry.version;
                return (
                  <li key={entry.version} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div>
                      <p className="text-sm font-semibold text-slate-800">
                        Bản xuất bản #{entry.version}
                        {publishedVersion === entry.version ? (
                          <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                            Đang xuất bản
                          </span>
                        ) : null}
                      </p>
                      <p className="text-xs text-slate-500">{formatDate(entry.published_at)}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRestore(entry.version)}
                      disabled={restoringVersion !== null}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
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
