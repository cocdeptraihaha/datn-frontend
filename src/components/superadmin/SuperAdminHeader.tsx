"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, ShieldCheck, User as UserIcon } from "lucide-react";
import api from "@/lib/api";

export default function SuperAdminHeader() {
  const router = useRouter();
  const [user, setUser] = useState<{ name: string; email: string } | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    fetchUser();
  }, []);

  const fetchUser = async () => {
    try {
      const res = await api.get("/auth/me");
      setUser(res.data.user);
    } catch (error) {
      console.error("Failed to fetch super admin user", error);
      // Let layout.tsx handle redirect if auth fails completely
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("access_token");
    router.push("/auth/login");
  };

  if (!mounted) return <header className="h-16 bg-white border-b border-slate-200 px-6" />;

  return (
    <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-6 shrink-0 z-10 sticky top-0 shadow-sm shadow-slate-100/50">
      <div className="flex items-center gap-2">
        <h1 className="text-lg font-bold text-slate-800 tracking-tight">Super Admin Dashboard</h1>
        <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-xs font-semibold">
          Platform
        </span>
      </div>

      <div className="flex items-center gap-4">
        {user ? (
          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <div className="text-sm font-semibold text-slate-800 flex items-center justify-end gap-1.5">
                {user.name}
                <ShieldCheck className="h-3.5 w-3.5 text-rose-500" />
              </div>
              <div className="text-xs text-slate-500 font-medium">{user.email}</div>
            </div>
            <div className="h-9 w-9 rounded-full bg-rose-600 flex items-center justify-center text-white ring-2 ring-rose-100">
              <UserIcon className="h-5 w-5" />
            </div>
          </div>
        ) : (
          <div className="h-9 w-32 bg-slate-100 animate-pulse rounded-md" />
        )}

        <div className="w-px h-6 bg-slate-200 mx-1"></div>

        <button
          onClick={handleLogout}
          className="flex items-center justify-center p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
          title="Đăng xuất"
        >
          <LogOut className="h-5 w-5" />
        </button>
      </div>
    </header>
  );
}
