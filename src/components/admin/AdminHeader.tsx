"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, User, Store, Loader2 } from "lucide-react";
import api from "@/lib/api";

export default function AdminHeader() {
  const router = useRouter();
  const [tenantInfo, setTenantInfo] = useState<{ id: string; domain: string } | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTenant = async () => {
      try {
        const res = await api.get("/tenant-info");
        setTenantInfo({
          id: res.data.tenant,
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

  const handleLogout = () => {
    localStorage.removeItem("access_token");
    router.push("/auth/login");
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
              `Store: ${tenantInfo?.id || "Local Store"}`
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
