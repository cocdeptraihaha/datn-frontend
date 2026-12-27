"use client";

import { useEffect, useState } from "react";
import { queryKeys } from "@/lib/query-keys";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { writeRememberedTenant } from "@/lib/useStoreStatus";

export type Store = { id: string; name: string; domain: string | null; logo_media_id?: number | null; logo_url?: string | null };
export type Membership = Store & { role: string };

export default function useMerchantStores({
  tenantId,
  memberships,
  refresh,
}: {
  tenantId: string | null;
  memberships: Membership[];
  refresh: () => Promise<unknown>;
}) {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { switchStore, switchingStoreId } = useAdminAccess();
  const [stores, setStores] = useState<Store[]>([]);
  const [status, setStatus] = useState<"loading" | "error" | "ready">(
    "loading",
  );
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

  const retry = () => {
    setStatus("loading");
    setReloadKey((k) => k + 1);
  };

  const onRenamed = (updated: Store) => {
    setStores((prev) => prev.map((s) => (s.id === updated.id ? updated : s)));
    if (updated.domain) void queryClient.invalidateQueries({ queryKey: queryKeys.tenantInfo(updated.domain) });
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

  return {
    stores,
    status,
    retry,
    onRenamed,
    onDeleted,
    onSwitch,
    switchingStoreId,
  };
}
