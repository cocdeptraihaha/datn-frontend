"use client";

import Link from "next/link";
import { ArrowRight, Loader2, Lock, Store } from "lucide-react";
import { useStoreStatus } from "@/lib/useStoreStatus";

/**
 * Chặn toàn bộ khu vực quản trị khi người dùng chưa có cửa hàng hoặc không
 * thuộc cửa hàng đang mở. Dashboard và mọi trang con sẽ hiển thị trạng thái
 * phù hợp thay vì gọi các API tenant (vốn sẽ thất bại với 403).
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
        <Loader2 className="h-6 w-6 text-slate-900 animate-spin" />
      </div>
    );
  }

  if (status === "no-access") {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-20 text-center">
        <Lock className="h-12 w-12 text-slate-300" />
        <h2 className="mt-4 text-xl font-semibold text-slate-900">
          Không có quyền truy cập
        </h2>
        <p className="mt-2 max-w-md text-sm text-slate-500">
          Tài khoản đang đăng nhập không phải thành viên của cửa hàng này. Hãy
          đăng nhập bằng tài khoản thuộc cửa hàng để tiếp tục.
        </p>
        <Link
          // ?switch=1: bỏ qua auto-redirect, để người dùng thật sự đổi được
          // tài khoản dù token cũ vẫn còn.
          href="/auth/login?switch=1"
          className="mt-6 inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
        >
          Đăng nhập tài khoản khác
          <ArrowRight className="h-4 w-4" />
        </Link>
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
          href="/subscription"
          className="mt-6 inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
        >
          Tạo cửa hàng
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
