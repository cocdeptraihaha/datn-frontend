"use client";

import Link from "next/link";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import StoreManagementActions from "@/components/admin/StoreManagementActions";
import { useAccessToken } from "@/lib/useAccessToken";
import useMerchantStores, { type Membership } from "@/features/admin/stores/useMerchantStores";

export default function MerchantStoresListPage() {
  const { stores: memberships, tenantId, loading, refresh } = useAdminAccess();
  const token = useAccessToken();
  if (loading) return <p className="admin-card">Đang tải…</p>;
  if (!memberships.some((m) => m.role === "owner")) {
    return <p className="admin-card p-6">Chỉ chủ cửa hàng có thể quản lý cửa hàng.</p>;
  }
  return (
    <section className="min-w-0 space-y-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <h1 className="text-2xl font-semibold">Quản lý cửa hàng</h1>
        <Link className="inline-flex min-h-11 items-center justify-center rounded-lg bg-[var(--app-primary)] px-4 py-2 text-sm font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2" href="/auth/create-store">
          Tạo cửa hàng
        </Link>
      </div>
      {token ? <StoreList key={token} tenantId={tenantId} memberships={memberships} refresh={refresh} /> : null}
    </section>
  );
}

function StoreList({ tenantId, memberships, refresh }: {
  tenantId: string | null; memberships: Membership[]; refresh: () => Promise<unknown>;
}) {
  const {
    stores,
    status,
    retry,
    onRenamed,
    onDeleted,
    onSwitch,
    switchingStoreId,
  } = useMerchantStores({ tenantId, memberships, refresh });
  if (status === "loading") return <p role="status" className="admin-card p-6">Đang tải danh sách cửa hàng…</p>;
  if (status === "error") return (
    <div className="admin-card space-y-3 p-6">
      <p>Không tải được danh sách cửa hàng.</p>
      <button type="button" className="rounded-lg border px-4 py-2 focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]" onClick={retry}>Thử lại</button>
    </div>
  );
  if (stores.length === 0) return <p className="admin-card p-6">Chưa có cửa hàng nào.</p>;
  return (
    <div className="min-w-0 rounded-xl border border-admin-border bg-card text-card-foreground">
      <div aria-hidden="true" className="hidden items-center justify-between rounded-t-xl border-b border-admin-border bg-muted px-5 py-3 text-sm font-medium text-muted-foreground sm:flex">
        <span>Cửa hàng</span>
        <span>Thao tác</span>
      </div>
      <ul role="list" className="divide-y divide-admin-border">
        {stores.map((store) => (
          <li key={store.id} className="flex min-w-0 flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-5">
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
              <div className="min-w-0 wrap-anywhere">
                <p className="font-medium">{store.name}</p>
                <p className="text-sm text-muted-foreground">{store.domain ?? "Chưa có tên miền"}</p>
              </div>
              {store.id === tenantId ? (
                <span className="rounded-full bg-[var(--app-accent)] px-2.5 py-1 text-xs font-medium text-[var(--app-accent-foreground)]">
                  Đang quản lý
                </span>
              ) : null}
            </div>
            <StoreManagementActions
              store={store}
              onRenamed={onRenamed}
              onDeleted={onDeleted}
              onSwitch={store.id === tenantId ? undefined : () => void onSwitch(store.id)}
              switchPending={switchingStoreId === store.id}
              switchDisabled={switchingStoreId !== null}
            />
          </li>
        ))}
      </ul>
    </div>
  );
}
