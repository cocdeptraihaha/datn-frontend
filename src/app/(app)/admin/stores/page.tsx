"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import StoreManagementActions from "@/components/admin/StoreManagementActions";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { useAccessToken } from "@/lib/useAccessToken";
import { writeRememberedTenant } from "@/lib/useStoreStatus";

type Store = { id: string; name: string; domain: string | null };
type Membership = Store & { role: string };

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
        <Link className="inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2" href="/auth/create-store">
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
  const queryClient = useQueryClient();
  const router = useRouter();
  const { switchStore, switchingStoreId } = useAdminAccess();
  const [stores, setStores] = useState<Store[]>([]);
  const [status, setStatus] = useState<"loading" | "error" | "ready">("loading");
  const [reloadKey, setReloadKey] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api.get("/auth/stores", { timeout: 15000, signal: controller.signal })
      .then((res) => {
        if (controller.signal.aborted) return;
        const result = unwrapData<Store[]>(res.data);
        if (!Array.isArray(result)) throw new Error("Invalid store list");
        setStores(result);
        setStatus("ready");
      })
      .catch(() => { if (!controller.signal.aborted) setStatus("error"); });
    return () => controller.abort();
  }, [reloadKey]);
  const onRenamed = (updated: Store) => {
    setStores((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    if (updated.id === tenantId) void refresh();
  };
  const onDeleted = (id: string) => {
    setStores((prev) => prev.filter((s) => s.id !== id));
    if (id !== tenantId) {
      void refresh();
      return;
    }
    writeRememberedTenant(null);
    queryClient.clear();
    const hasOther = memberships.some((m) => m.id !== id);
    window.location.assign(hasOther ? "/admin/select-store" : "/admin");
  };
  const onSwitch = async (id: string) => {
    if (await switchStore(id)) router.push("/admin");
  };
  if (status === "loading") return <p role="status" className="admin-card p-6">Đang tải danh sách cửa hàng…</p>;
  if (status === "error") return (
    <div className="admin-card space-y-3 p-6">
      <p>Không tải được danh sách cửa hàng.</p>
      <button type="button" className="rounded-lg border px-4 py-2 focus-visible:ring-2 focus-visible:ring-emerald-500" onClick={() => { setStatus("loading"); setReloadKey((k) => k + 1); }}>Thử lại</button>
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
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 [html[data-app-theme=dark]_&]:bg-emerald-950 [html[data-app-theme=dark]_&]:text-emerald-200">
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
