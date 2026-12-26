"use client";

import { useEffect, useSyncExternalStore } from "react";
import { unwrapData } from "@/lib/apiEnvelope";
import { useTenantInfoQuery } from "@/features/catalog/queries";
import {
  clearStorefrontSuspension,
  getStorefrontSuspensionNotice,
  getStorefrontSuspensionNoticeAt,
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
  const infoQuery = useTenantInfoQuery(enabled, true);
  const info = unwrapData<TenantInfoPayload>(infoQuery.data) ?? null;
  const eventNotice = useSyncExternalStore(
    subscribeStorefrontSuspension,
    getStorefrontSuspensionNotice,
    getServerEventNotice,
  );

  // A checkout error may arrive before the tenant-info cache refreshes. Do
  // not clear it from an older cached active response. A *new* successful
  // active response may reopen the storefront after the merchant renews.
  const noticeAt = getStorefrontSuspensionNoticeAt();
  const freshOpen = enabled && info?.status === "active" && info?.open_for_sales !== false
    && Boolean(infoQuery.dataUpdatedAt && infoQuery.dataUpdatedAt > noticeAt);
  const effectiveEvent = freshOpen ? null : eventNotice;
  const refetchInfo = infoQuery.refetch;
  useEffect(() => {
    if (!enabled || !eventNotice) return;
    if (freshOpen) {
      clearStorefrontSuspension();
    } else if (typeof refetchInfo === "function") {
      void refetchInfo({ cancelRefetch: false });
    }
  }, [enabled, eventNotice, freshOpen, refetchInfo]);

  const infoSuspended = info?.status === "suspended";
  const notice = infoSuspended ? info?.notice ?? effectiveEvent : effectiveEvent ?? info?.notice ?? null;
  const suspended = infoSuspended || notice?.code === "tenant_suspended";
  const openForSales = !suspended && info?.open_for_sales !== false && notice?.code !== "subscription_required";

  return {
    suspended,
    openForSales,
    notice,
    status: info?.status ?? null,
  };
}
