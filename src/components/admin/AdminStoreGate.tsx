"use client";

import Link from "next/link";
import { ArrowRight, Loader2, Store } from "lucide-react";
import { useStoreStatus } from "@/lib/useStoreStatus";

/**
 * Chặn toàn bộ khu vực quản trị khi người dùng chưa có cửa hàng.
 * Dashboard và mọi trang con sẽ hiển thị trạng thái "Không có dữ liệu"
 * thay vì gọi các API tenant (vốn sẽ thất bại).
 */
export default function AdminStoreGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const status = useStoreStatus();

  if (status === "loading") {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-slate-900" />
      </div>
    );
  }

  if (status === "no-store") {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-20 text-center">
        <Store className="h-12 w-12 text-slate-300" />
        <h2 className="mt-4 text-xl font-semibold text-slate-900">
          Không có dữ liệu
        </h2>
        <p className="mt-2 max-w-md text-sm text-slate-500">
          Bạn chưa có cửa hàng nào. Tạo cửa hàng đầu tiên để bắt đầu thêm sản
          phẩm và bán hàng.
        </p>
        <Link
          href="/auth/create-store"
          className="mt-6 inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
        >
          Tạo cửa hàng
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
