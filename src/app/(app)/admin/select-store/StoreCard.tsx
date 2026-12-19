"use client";

import { ArrowRight, Loader2, ShieldCheck, ShoppingBag, Store } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { AdminStoreOption } from "@/components/admin/AdminAccessProvider";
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

export const permissionChips = (store: AdminStoreOption): string[] => {
  if (store.role !== "staff") return [];
  if (store.groups == null) return ["Quyền mặc định"];
  if (store.groups.length === 0) return ["Chưa được cấp quyền"];

  return store.groups.map((key) => groupLabel(key));
};

type StoreCardProps = {
  store: AdminStoreOption;
  current: boolean;
  pending: boolean;
  disabled: boolean;
  onSelect: () => void;
};

export default function StoreCard({
  store,
  current,
  pending,
  disabled,
  onSelect,
}: StoreCardProps) {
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
