"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowRight, Boxes, Loader2, ShieldCheck, ShoppingBag, Store } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { toast } from "sonner";
import { useAdminAccess, type AdminStoreOption } from "@/components/admin/AdminAccessProvider";
import { groupLabel } from "@/lib/staffPermissions";
import { writeRememberedTenant } from "@/lib/useStoreStatus";

type RoleMeta = {
  label: string;
  icon: LucideIcon;
  accent: string;
};

const roleMeta = (role: string): RoleMeta => {
  if (role === "owner") {
    return {
      label: "Chủ cửa hàng",
      icon: Store,
      accent: "bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-400/30",
    };
  }

  if (role === "admin") {
    return {
      label: "Quản trị viên",
      icon: ShieldCheck,
      accent: "bg-emerald-500/15 text-emerald-300 ring-1 ring-inset ring-emerald-400/30",
    };
  }

  return {
    label: "Nhân viên",
    icon: ShoppingBag,
    accent: "bg-amber-500/15 text-amber-300 ring-1 ring-inset ring-amber-400/30",
  };
};

/**
 * Nhãn nhóm quyền của một membership staff. `null` là membership cũ dùng
 * allowlist theo vai trò; `[]` là phạm vi tường minh rỗng.
 */
const permissionChips = (store: AdminStoreOption): string[] => {
  if (store.role !== "staff") return [];
  if (store.groups == null) return ["Quyền mặc định"];
  if (store.groups.length === 0) return ["Chưa được cấp quyền"];

  return store.groups.map((key) => groupLabel(key));
};

function StoreCard({
  store,
  current,
  pending,
  disabled,
  onSelect,
}: {
  store: AdminStoreOption;
  current: boolean;
  pending: boolean;
  disabled: boolean;
  onSelect: () => void;
}) {
  const meta = roleMeta(store.role);
  const Icon = meta.icon;
  const chips = permissionChips(store);

  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={disabled}
      aria-busy={pending}
      className="group flex flex-col gap-6 rounded-2xl border border-white/10 bg-[#0b0c10] p-6 text-left shadow-xl shadow-slate-900/10 transition hover:-translate-y-0.5 hover:border-emerald-400/60 hover:bg-[#111218] focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-50 disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0"
    >
      <div className="flex items-start gap-4">
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${meta.accent}`}>
          <Icon className="h-6 w-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-lg font-semibold text-white">{store.name}</span>
            {current ? (
              <span className="shrink-0 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-200">
                Đang chọn
              </span>
            ) : null}
          </span>
          <span className="mt-1 block truncate text-xs text-slate-400">
            {store.domain ?? "Chưa có tên miền"}
          </span>
        </span>
      </div>

      <div className="mt-auto space-y-3 border-t border-dashed border-white/10 pt-4">
        <div className="flex items-end justify-between gap-4">
          <span className="min-w-0">
            <span className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-slate-500">
              Vai trò
            </span>
            <span className="mt-1 block truncate text-sm font-semibold text-slate-100">
              {meta.label}
            </span>
          </span>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-white text-slate-900 transition group-hover:bg-emerald-400 group-hover:text-white">
            {pending ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <ArrowRight className="h-5 w-5" />
            )}
          </span>
        </div>

        {chips.length > 0 ? (
          <div className="flex flex-wrap gap-1.5">
            {chips.map((chip) => (
              <span
                key={chip}
                className="rounded-full bg-white/5 px-2 py-0.5 text-[11px] font-medium text-slate-300 ring-1 ring-inset ring-white/10"
              >
                {chip}
              </span>
            ))}
          </div>
        ) : null}
      </div>
    </button>
  );
}

export default function SelectStorePage() {
  const { stores, tenantId, loading, refresh } = useAdminAccess();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [pendingId, setPendingId] = useState<string | null>(null);

  const selectStore = async (store: AdminStoreOption) => {
    if (pendingId) return;

    const previousTenantId = tenantId;
    setPendingId(store.id);
    writeRememberedTenant(store.id);

    // Drop the cached data of the previous tenant before the admin screens
    // refetch, so lists, pending previews and detail caches cannot leak across
    // stores behind the same URLs. Clearing alone leaves the already-mounted
    // access observer on the old shop, so refetch it explicitly before the
    // shared admin layout keeps the provider mounted across the route push.
    queryClient.clear();

    try {
      const result = await refresh();
      if (result.isError) throw result.error;

      // Only enter the shop the server actually confirmed. A lost header or a
      // context for another store must not navigate into the wrong shop.
      if (result.tenantId !== store.id) {
        throw new Error("Mismatched tenant context");
      }

      router.push("/admin");
    } catch {
      // A membership can be revoked between rendering the cards and clicking
      // one. Restore the previous valid shop so the chooser stays retryable.
      writeRememberedTenant(previousTenantId);
      toast.error("Không thể mở cửa hàng này. Quyền truy cập có thể đã thay đổi.");
      await refresh();
    } finally {
      setPendingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-slate-900">
            Chọn cửa hàng
          </h1>
          <p className="mt-2 max-w-2xl text-base text-slate-600">
            Chọn cửa hàng bạn muốn quản lý. Mọi thao tác sau đó sẽ áp dụng cho cửa hàng này.
          </p>
        </div>
        <Link
          href="/admin"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" />
          Tổng quan
        </Link>
      </header>

      {loading ? (
        <div aria-live="polite" className="flex flex-col items-center justify-center gap-3 py-24 text-center">
          <Loader2 className="h-6 w-6 animate-spin text-slate-900" />
          {pendingId ? <p className="text-sm text-slate-500">Đang chuyển cửa hàng…</p> : null}
        </div>
      ) : stores.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-20 text-center">
          <Boxes className="h-12 w-12 text-slate-300" />
          <h2 className="mt-4 text-xl font-semibold text-slate-900">
            Chưa có cửa hàng
          </h2>
          <p className="mt-2 max-w-md text-sm text-slate-500">
            Tạo cửa hàng đầu tiên để bắt đầu thêm sản phẩm và bán hàng.
          </p>
          <Link
            href="/subscription"
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-700"
          >
            Tạo cửa hàng
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
          {stores.map((store) => (
            <StoreCard
              key={store.id}
              store={store}
              current={store.id === tenantId}
              pending={pendingId === store.id}
              disabled={pendingId !== null}
              onSelect={() => {
                void selectStore(store);
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
