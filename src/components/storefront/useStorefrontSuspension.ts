"use client";

import { useSyncExternalStore } from "react";
import { unwrapData } from "@/lib/apiEnvelope";
import { useTenantInfoQuery } from "@/features/catalog/queries";
import {
  getStorefrontSuspensionNotice,
  subscribeStorefrontSuspension,
  type StorefrontSuspensionNotice,
} from "@/lib/storefront-suspension";

type TenantInfoPayload = {
  status?: string | null;
  open_for_sales?: boolean | null;
  notice?: StorefrontSuspensionNotice | null;
};

const getServerEventNotice = (): StorefrontSuspensionNotice | null => null;

export function useStorefrontSuspension(enabled = true) {
  const infoQuery = useTenantInfoQuery(enabled);
  const info = unwrapData<TenantInfoPayload>(infoQuery.data) ?? null;
  const eventNotice = useSyncExternalStore(
    subscribeStorefrontSuspension,
    getStorefrontSuspensionNotice,
    getServerEventNotice,
  );

  const infoSuspended = info?.status === "suspended" || info?.open_for_sales === false;
  const notice = eventNotice ?? info?.notice ?? null;
  const suspended = infoSuspended || notice?.code === "tenant_suspended";
  const openForSales = !suspended && info?.open_for_sales !== false;

  return {
    suspended,
    openForSales,
    notice,
    status: info?.status ?? null,
  };
}
