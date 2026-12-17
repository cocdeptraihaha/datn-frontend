"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { LogOut, ShieldCheck } from "lucide-react";
import { useAuthMeQuery } from "@/lib/queries";
import { unwrapData } from "@/lib/apiEnvelope";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AppThemeToggle,
  APP_THEME_STORAGE_KEY,
  useAppTheme,
} from "@/components/ui/app-theme";

type AdminProfile = { name?: string | null; email?: string | null };

function getInitials(value: string) {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "SA";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();

  const first = parts[0] ?? "";
  const last = parts[parts.length - 1] ?? "";
  if (!first || !last) return "SA";
  return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
}

export default function SuperAdminHeader() {
  const router = useRouter();
  const { setMode } = useAppTheme();
  const access = useSuperAdminAccess();
  const accessUser = access.user as AdminProfile | null;
  const { data } = useAuthMeQuery(!accessUser);
  const themeInitialised = useRef(false);

  const user = accessUser ?? (data ? unwrapData<AdminProfile>(data) : null);

  useEffect(() => {
    if (themeInitialised.current) return;
    themeInitialised.current = true;

    let stored: string | null = null;
    try {
      stored = window.localStorage.getItem(APP_THEME_STORAGE_KEY);
    } catch {
      stored = null;
    }

    if (stored === null) setMode("dark");
  }, [setMode]);

  const handleLogout = () => {
    try {
      window.localStorage.removeItem("access_token");
    } catch {
      // Storage may be blocked; navigation must still happen.
    }
    router.push("/auth/login");
  };

  const displayName = user?.name?.trim() || user?.email?.split("@")[0] || "Quản trị viên";
  const initials = getInitials(displayName);

  return (
    <header className="sticky top-0 z-20 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[var(--sa-border)] bg-[var(--sa-bg)] px-3 sm:px-5">
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel)] text-[var(--sa-accent)] min-[1025px]:hidden">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
        </span>
        <p className="min-w-0 truncate text-sm font-semibold text-[var(--sa-text)] min-[1025px]:hidden">
          Tenantify Super Admin
        </p>
        <div className="hidden min-w-0 items-center gap-2 min-[1025px]:flex">
          <p className="min-w-0 truncate text-sm font-medium text-[var(--sa-muted)]">
            Cổng quản trị nền tảng
          </p>
          <span className="hidden shrink-0 rounded-full border border-[var(--sa-border)] bg-[var(--sa-panel)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--sa-muted)] lg:inline">
            {access.roleLabel}
          </span>
          {access.isLegacyFallback ? (
            <span
              title="API phân quyền nền tảng chưa sẵn sàng; đang dùng quyền Super Admin hiện hữu."
              className="hidden shrink-0 rounded-full border border-[color:var(--sa-warning)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--sa-warning)] xl:inline"
            >
              Phân quyền legacy
            </span>
          ) : null}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
        {access.isError ? (
          <span role="alert" className="hidden text-xs font-medium text-[var(--sa-danger)] sm:inline">
            Không tải được phân quyền
          </span>
        ) : null}
        {user ? (
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="hidden min-w-0 text-right sm:block">
              <p className="max-w-[220px] truncate text-sm font-semibold leading-tight text-[var(--sa-text)]">
                {displayName}
              </p>
              <p className="max-w-[220px] truncate text-xs leading-tight text-[var(--sa-muted)]">
                {user.email}
              </p>
            </div>
            <div
              role="img"
              aria-label={`Tài khoản: ${displayName}`}
              title={displayName}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] text-xs font-semibold text-[var(--sa-accent)]"
            >
              {initials}
            </div>
          </div>
        ) : (
          <div
            aria-hidden="true"
            className="h-10 w-10 shrink-0 animate-pulse rounded-full bg-[var(--sa-panel-raised)] motion-reduce:animate-none"
          />
        )}

        <AppThemeToggle className="min-h-11 min-w-11" />

        <button
          type="button"
          onClick={handleLogout}
          aria-label="Đăng xuất"
          title="Đăng xuất"
          className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-[var(--sa-muted)] transition-colors hover:bg-[var(--sa-panel-raised)] hover:text-[var(--sa-danger)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sa-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--sa-bg)]"
        >
          <LogOut className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
