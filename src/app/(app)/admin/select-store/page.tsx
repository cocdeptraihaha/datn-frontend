"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Boxes, Loader2, ShieldCheck, ShoppingBag, Store } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useAdminAccess, type AdminStoreOption } from "@/components/admin/AdminAccessProvider";
import { groupLabel } from "@/lib/staffPermissions";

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
      accent: "bg-[var(--app-accent)] text-[var(--app-accent-foreground)] ring-1 ring-inset ring-[var(--app-focus)]",
    };
  }

  if (role === "admin") {
    return {
      label: "Quản trị viên",
      icon: ShieldCheck,
      accent: "bg-[var(--app-accent)] text-[var(--app-accent-foreground)] ring-1 ring-inset ring-[var(--app-focus)]",
    };
  }

  return {
    label: "Nhân viên",
    icon: ShoppingBag,
    accent: "bg-[var(--app-warning-bg)] text-[var(--app-warning)] ring-1 ring-inset ring-[var(--app-warning-border)]",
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
      className="group flex flex-col gap-6 rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] p-6 text-left text-[var(--app-card-foreground)] shadow-xl transition hover:-translate-y-0.5 hover:border-[var(--app-focus)] hover:bg-[var(--app-muted)] focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-canvas)] disabled:cursor-not-allowed disabled:opacity-70 disabled:hover:translate-y-0"
    >
      <div className="flex items-start gap-4">
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${meta.accent}`}>
          <Icon className="h-6 w-6" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-lg font-semibold text-[var(--app-card-foreground)]">{store.name}</span>
            {current ? (
              <span className="shrink-0 rounded-full bg-[var(--app-accent)] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[var(--app-accent-foreground)]">
                Đang chọn
              </span>
            ) : null}
          </span>
          <span className="mt-1 block truncate text-xs text-[var(--app-muted-foreground)]">
            {store.domain ?? "Chưa có tên miền"}
          </span>
        </span>
      </div>

      <div className="mt-auto space-y-3 border-t border-dashed border-[var(--app-border)] pt-4">
        <div className="flex items-end justify-between gap-4">
          <span className="min-w-0">
            <span className="block text-[10px] font-semibold uppercase tracking-[0.2em] text-[var(--app-muted-foreground)]">
              Vai trò
            </span>
            <span className="mt-1 block truncate text-sm font-semibold text-[var(--app-card-foreground)]">
              {meta.label}
            </span>
          </span>
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--app-muted)] text-[var(--app-card-foreground)] transition group-hover:bg-[var(--app-primary)] group-hover:text-[var(--app-primary-foreground)]">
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
                className="rounded-full bg-[var(--app-muted)] px-2 py-0.5 text-[11px] font-medium text-[var(--app-muted-foreground)] ring-1 ring-inset ring-[var(--app-border)]"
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
  const { stores, tenantId, loading, switchStore, switchingStoreId: pendingId } = useAdminAccess();
  const router = useRouter();

  const selectStore = async (store: AdminStoreOption) => {
    if (pendingId) return;
    if (store.id === tenantId || await switchStore(store.id)) router.push("/admin");
  };

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[var(--app-card-foreground)]">
            Chọn cửa hàng
          </h1>
          <p className="mt-2 max-w-2xl text-base text-[var(--app-muted-foreground)]">
            Chọn cửa hàng bạn muốn quản lý. Mọi thao tác sau đó sẽ áp dụng cho cửa hàng này.
          </p>
        </div>
        <Link
          href="/admin"
          className="inline-flex items-center gap-2 rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-4 py-2.5 text-sm font-medium text-[var(--app-card-foreground)] transition-colors hover:bg-[var(--app-muted)]"
        >
          <ArrowLeft className="h-4 w-4" />
          Tổng quan
        </Link>
      </header>

      {loading ? (
        <div aria-live="polite" className="flex flex-col items-center justify-center gap-3 py-24 text-center">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--app-card-foreground)]" />
          {pendingId ? <p className="text-sm text-[var(--app-muted-foreground)]">Đang chuyển cửa hàng…</p> : null}
        </div>
      ) : stores.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[var(--app-input)] bg-[var(--app-card)] px-6 py-20 text-center">
          <Boxes className="h-12 w-12 text-[var(--app-muted-foreground)]" />
          <h2 className="mt-4 text-xl font-semibold text-[var(--app-card-foreground)]">
            Chưa có cửa hàng
          </h2>
          <p className="mt-2 max-w-md text-sm text-[var(--app-muted-foreground)]">
            Tạo cửa hàng đầu tiên để bắt đầu thêm sản phẩm và bán hàng.
          </p>
          <Link
            href="/subscription"
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-lg bg-[var(--app-primary)] px-5 py-2.5 text-sm font-medium text-[var(--app-primary-foreground)] transition-colors hover:bg-[var(--app-primary-hover)]"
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
