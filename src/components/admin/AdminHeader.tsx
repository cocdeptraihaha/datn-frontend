"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, User, Store, Loader2 } from "lucide-react";
import api, { CENTRAL_ORIGIN_KEY, isTenantHost } from "@/lib/api";

export default function AdminHeader() {
  const router = useRouter();
  const [tenantInfo, setTenantInfo] = useState<{ id: string; name: string; domain: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTenant = async () => {
      try {
        const res = await api.get("/tenant-info");
        setTenantInfo({
          id: res.data.tenant ?? res.data.tenant_id,
          name: res.data.name ?? res.data.tenant ?? res.data.tenant_id,
          domain: res.data.domain,
        });
      } catch {
        // Fallback
      } finally {
        setLoading(false);
      }
    };
    fetchTenant();
  }, []);

  const handleLogout = async () => {
    // Thu hồi token phía server trước khi xóa phiên cục bộ.
    try {
      await api.post("/auth/logout");
    } catch {
      // Token có thể đã hết hạn — vẫn tiếp tục đăng xuất phía client.
    }

    localStorage.removeItem("access_token");

    // Trên subdomain cửa hàng: quay về trang đăng nhập của host trung tâm
    // (đúng host người dùng đã đăng nhập, nếu có), không ở lại subdomain shop.
    if (isTenantHost()) {
      const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost";
      const port = window.location.port ? `:${window.location.port}` : "";
      const fallbackOrigin = `${window.location.protocol}//app.${rootDomain}${port}`;
      const centralOrigin =
        localStorage.getItem(CENTRAL_ORIGIN_KEY) || fallbackOrigin;

      window.location.replace(`${centralOrigin}/auth/login`);
      return;
    }

    // replace để nút Back không đưa ngược vào khu admin vừa đăng xuất.
    router.replace("/auth/login");
  };

  return (
    <header className="h-16 bg-white border-b border-gray-200 px-6 flex items-center justify-between shrink-0">
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 bg-indigo-50 border border-indigo-100 px-3 py-1.5 rounded-lg">
          <Store className="h-4 w-4 text-indigo-600" />
          <span className="text-xs font-semibold text-indigo-900">
            {loading ? (
              <Loader2 className="h-3 w-3 animate-spin inline" />
            ) : (
              `Store: ${tenantInfo?.name || "Local Store"}`
            )}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2 text-sm text-gray-700 font-medium">
          <div className="h-8 w-8 rounded-full bg-slate-100 flex items-center justify-center border border-slate-200">
            <User className="h-4 w-4 text-slate-600" />
          </div>
          <span className="hidden sm:inline">Merchant Admin</span>
        </div>

        <button
          onClick={handleLogout}
          className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors border border-transparent hover:border-red-200"
          title="Đăng xuất"
        >
          <LogOut className="h-4 w-4" />
          <span className="hidden sm:inline">Đăng xuất</span>
        </button>
      </div>
    </header>
  );
}
