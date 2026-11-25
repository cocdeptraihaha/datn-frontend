"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChevronDown, LogOut, User, Store, Loader2 } from "lucide-react";
import api, { TENANT_ID_KEY } from "@/lib/api";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import SubscriptionStatusBadge from "@/components/admin/SubscriptionStatusBadge";

export default function AdminHeader() {
  const router = useRouter();
  const { tenantName, loading, stores } = useAdminAccess();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    if (loggingOut) return;
    setLoggingOut(true);

    // Thu hồi token phía server trước khi xóa phiên cục bộ.
    try {
      await api.post("/auth/logout");
    } catch {
      // Token có thể đã hết hạn — vẫn tiếp tục đăng xuất phía client.
    }

    localStorage.removeItem("access_token");
    localStorage.removeItem(TENANT_ID_KEY);
    router.replace("/auth/login");
  };

  return (
    <header className="h-16 bg-white border-b border-gray-200 px-4 sm:px-6 flex items-center justify-between gap-3 shrink-0">
      <div className="flex min-w-0 items-center gap-2 sm:gap-3">
        {stores.length > 1 ? (
          <Link
            href="/admin/select-store"
            title="Chọn cửa hàng"
            className="flex min-w-0 items-center gap-2 rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-900 transition-colors hover:bg-indigo-100"
          >
            <Store className="h-4 w-4 shrink-0 text-indigo-600" />
            {loading ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <>
                <span className="truncate">Store: {tenantName || "Local Store"}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-indigo-500" />
              </>
            )}
          </Link>
        ) : (
          <div className="flex min-w-0 items-center gap-2 rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-1.5">
            <Store className="h-4 w-4 shrink-0 text-indigo-600" />
            <span className="truncate text-xs font-semibold text-indigo-900">
              {loading ? (
                <Loader2 className="h-3 w-3 animate-spin inline" />
              ) : (
                `Store: ${tenantName || "Local Store"}`
              )}
            </span>
          </div>
        )}
        <SubscriptionStatusBadge />
      </div>

      <div className="flex shrink-0 items-center gap-4">
        <div className="flex items-center gap-2 text-sm text-gray-700 font-medium">
          <div className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center border border-slate-200">
            <User className="h-4 w-4 text-slate-600" />
          </div>
          <span className="hidden sm:inline">Merchant Admin</span>
        </div>

        <button
          onClick={handleLogout}
          disabled={loggingOut}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors border border-transparent hover:border-red-200 disabled:opacity-60"
          title="Đăng xuất"
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">Đăng xuất</span>
        </button>
      </div>
    </header>
  );
}
