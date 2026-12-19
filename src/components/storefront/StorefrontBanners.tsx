"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import BannerContent from "@/page-builder/components/BannerContent";
import CompactStorefrontBanner from "./CompactStorefrontBanner";
import StorefrontBannerPopup from "./StorefrontBannerPopup";
import StorefrontStickyBanner from "./StorefrontStickyBanner";
import { safeSessionGet, safeSessionSet } from "./banner-session";
import type { StorefrontBanner, StorefrontBannerPlacement } from "@/page-builder/types";

export type StorefrontBannersProps = {
  placement: StorefrontBannerPlacement;
  banners: StorefrontBanner[];
  shop: string;
  categorySlug?: string;
  excludeInteractive?: boolean;
};

function isInteractiveOverlay(placement: StorefrontBannerPlacement): boolean {
  return placement === "popup" || placement === "sticky";
}

const noopSubscribe = () => () => {};

function useClientOnly() {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

export default function StorefrontBanners({
  placement,
  banners,
  shop,
  categorySlug,
  excludeInteractive = false,
}: StorefrontBannersProps) {
  const isClient = useClientOnly();
  const [dismissedVersion, setDismissedVersion] = useState(0);

  const dismissed = useMemo(() => {
    const next = new Set<string>();
    if (!isClient) {
      return next;
    }

    banners.forEach((banner) => {
      if (safeSessionGet(shop, banner.id)) {
        next.add(banner.id);
      }
    });

    return next;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [banners, shop, isClient, dismissedVersion]);

  const markDismissed = (id: string) => {
    safeSessionSet(shop, id);
    setDismissedVersion((v) => v + 1);
  };

  const filtered = banners.filter((banner) => {
    if (banner.placement !== placement) {
      return false;
    }

    if (placement === "category" && categorySlug && banner.categorySlug && banner.categorySlug !== categorySlug) {
      return false;
    }

    if (excludeInteractive && isInteractiveOverlay(placement)) {
      return false;
    }

    return true;
  });

  if (!isClient || filtered.length === 0) {
    return null;
  }

  if (placement === "popup") {
    const visible = filtered.filter((banner) => !dismissed.has(banner.id));
    const banner = visible[0];

    if (!banner) {
      return null;
    }

    return (
      <StorefrontBannerPopup
        key={banner.id}
        banner={banner}
        shop={shop}
        onDismiss={(id) => {
          markDismissed(id);
        }}
      />
    );
  }

  if (placement === "sticky") {
    return (
      <div className="pointer-events-none fixed bottom-4 right-4 z-[90] flex max-w-[min(20rem,90vw)] flex-col gap-3">
        {filtered.map((banner) => (
          <StorefrontStickyBanner
            key={banner.id}
            banner={banner}
            shop={shop}
            onDismiss={(id) => markDismissed(id)}
          />
        ))}
      </div>
    );
  }

  if (placement === "above-header" || placement === "below-header") {
    return (
      <div className="space-y-1">
        {filtered.map((banner) => (
          <CompactStorefrontBanner key={banner.id} content={banner.content} />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4 max-sm:space-y-3">
      {filtered.map((banner) => (
        <div key={banner.id}>
          <BannerContent slide={banner.content} align="center" tenantStyle />
        </div>
      ))}
    </div>
  );
}
