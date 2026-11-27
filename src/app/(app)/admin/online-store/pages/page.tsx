"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, FileText, Loader2, Palette } from "lucide-react";
import { sitePagesQueryOptions } from "@/lib/queries";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";

const typeLabels: Record<string, string> = {
  home: "Trang chủ",
  content: "Nội dung",
  policy: "Chính sách",
};

export default function OnlineStorePagesPage() {
  const { can, loading: accessLoading } = useAdminAccess();
  const hasAccess = can("site_pages.manage");

  const pagesQuery = useQuery({
    ...sitePagesQueryOptions,
    enabled: !accessLoading && hasAccess,
  });

  const pages = pagesQuery.data ?? [];
  const loading = pagesQuery.isLoading;
  const error = pagesQuery.isError ? "Không tải được danh sách trang." : null;

  if (accessLoading || (hasAccess && loading)) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
        Đang tải danh sách trang...
      </div>
    );
  }

  if (!hasAccess) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
        Bạn không có quyền thiết kế trang cửa hàng.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <div className="flex items-center gap-2 text-sm font-medium text-emerald-600">
          <Palette className="h-4 w-4" />
          Thiết kế cửa hàng
        </div>
        <h1 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900">Trang nội dung</h1>
        <p className="mt-2 text-sm text-slate-600">
          Chỉnh bố cục trang chủ, giới thiệu, liên hệ và chính sách. Thay đổi được lưu nháp; chỉ nội dung đã
          xuất bản mới hiển thị trên storefront.
        </p>
      </header>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        {pages.map((page) => (
          <Link
            key={page.slug}
            href={`/admin/online-store/pages/${page.slug}`}
            className="group rounded-xl border border-slate-200 bg-white p-5 transition-colors hover:border-emerald-300 hover:shadow-sm"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="rounded-lg bg-emerald-50 p-2.5 text-emerald-600">
                  <FileText className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="font-semibold text-slate-900">{page.title}</h2>
                  <p className="text-xs text-slate-500">
                    {page.slug} · {typeLabels[page.page_type] ?? page.page_type}
                  </p>
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-slate-300 transition-colors group-hover:text-emerald-500" />
            </div>

            <div className="mt-4 flex items-center gap-2 text-xs">
              {page.has_unpublished_changes ? (
                <span
                  title="Có thay đổi chưa xuất bản"
                  aria-label="Có thay đổi chưa xuất bản"
                  className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-amber-100 px-2 text-sm font-bold text-amber-700"
                >
                  !
                </span>
              ) : (
                <>
                  <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-600">Nháp</span>
                  {page.published_version ? (
                    <span className="rounded-full bg-emerald-50 px-2 py-1 text-emerald-700">
                      Đã xuất bản
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-50 px-2 py-1 text-amber-700">Chưa xuất bản</span>
                  )}
                </>
              )}
            </div>
          </Link>
        ))}
      </div>

      {pages.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
          Chưa có trang nào. Hãy chạy seeder trang mặc định cho cửa hàng.
        </div>
      ) : null}
    </div>
  );
}
