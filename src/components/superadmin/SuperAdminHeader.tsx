"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, ShieldCheck, User as UserIcon } from "lucide-react";
import { useAuthMeQuery } from "@/lib/queries";
import { AppThemeToggle } from "@/components/ui/app-theme";

export default function SuperAdminHeader() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);
  const { data } = useAuthMeQuery();
  const user: { name: string; email: string } | null = data?.user ?? null;

  useEffect(() => {
    // Let hydration handle mounted
    queueMicrotask(() => setMounted(true));
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("access_token");
    router.push("/auth/login");
  };

  if (!mounted) return <header className="h-16 bg-card border-b border-border px-6" />;

  return (
    <header className="h-16 bg-card border-b border-border flex items-center justify-between px-6 shrink-0 z-10 sticky top-0 shadow-sm shadow-slate-100/50">
      <div className="flex items-center gap-2">
        <h1 className="text-lg font-bold text-card-foreground tracking-tight">Super Admin Dashboard</h1>
        <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-xs font-semibold">
          Platform
        </span>
      </div>

      <div className="flex items-center gap-4">
        {user ? (
          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <div className="text-sm font-semibold text-card-foreground flex items-center justify-end gap-1.5">
                {user.name}
                <ShieldCheck className="h-3.5 w-3.5 text-rose-500" />
              </div>
              <div className="text-xs text-muted-foreground font-medium">{user.email}</div>
            </div>
            <div className="h-9 w-9 rounded-full bg-rose-600 flex items-center justify-center text-white ring-2 ring-rose-100">
              <UserIcon className="h-5 w-5" />
            </div>
          </div>
        ) : (
          <div className="h-9 w-32 bg-muted animate-pulse rounded-md" />
        )}

        <AppThemeToggle />

        <div className="w-px h-6 bg-border mx-1"></div>

        <button
          onClick={handleLogout}
          className="flex items-center justify-center p-2 text-muted-foreground hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
          title="Đăng xuất"
        >
          <LogOut className="h-5 w-5" />
        </button>
      </div>
    </header>
  );
}
