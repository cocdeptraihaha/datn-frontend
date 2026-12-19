"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Boxes, Loader2 } from "lucide-react";
import { useAdminAccess, type AdminStoreOption } from "@/components/admin/AdminAccessProvider";
import StoreCard from "./StoreCard";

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
