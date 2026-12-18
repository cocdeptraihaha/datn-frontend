"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import BannerContent from "@/page-builder/components/BannerContent";
import CompactStorefrontBanner from "./CompactStorefrontBanner";
import { useStorefrontTheme } from "./StorefrontThemeProvider";
import { getStorefrontThemeStyle } from "@/lib/storefront-theme";
import type { StorefrontBanner, StorefrontBannerPlacement } from "@/page-builder/types";

const popupKey = (shop: string, id: string) => `storefront-banner-${shop}-${id}`;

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

function safeSessionGet(shop: string, id: string): boolean {
  try {
    return typeof window !== "undefined" && window.sessionStorage.getItem(popupKey(shop, id)) === "1";
  } catch {
    return false;
  }
}

function safeSessionSet(shop: string, id: string) {
  try {
    window.sessionStorage.setItem(popupKey(shop, id), "1");
  } catch {
    // ignore storage errors
  }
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
    // dismissedVersion is intentionally included to force re-read after a dismiss.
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
          <StickyBanner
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

type StorefrontBannerPopupProps = {
  banner: StorefrontBanner;
  shop: string;
  onDismiss: (id: string) => void;
};

function StickyBanner({ banner, shop, onDismiss }: StorefrontBannerPopupProps) {
  const [closed, setClosed] = useState(safeSessionGet(shop, banner.id));

  if (closed) {
    return null;
  }

  return (
    <div className="pointer-events-auto max-h-[min(20rem,60vh)] max-w-[min(20rem,90vw)] overflow-auto rounded-2xl border border-tenant-foreground/10 bg-tenant-surface p-2 shadow-lg shadow-tenant-foreground/10">
      <div className="relative">
        <button
          type="button"
          onClick={() => {
            safeSessionSet(shop, banner.id);
            setClosed(true);
            onDismiss(banner.id);
          }}
          aria-label="Đóng"
          className="absolute -right-1 -top-1 z-10 rounded-full bg-tenant-surface p-1.5 text-tenant-foreground/60 shadow-sm ring-1 ring-tenant-foreground/10 transition hover:bg-tenant-background focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary max-sm:flex max-sm:h-11 max-sm:w-11 max-sm:min-w-11 max-sm:items-center max-sm:justify-center max-sm:p-0"
        >
          <X className="h-3.5 w-3.5 max-sm:h-5 max-sm:w-5" />
        </button>
        <BannerContent slide={banner.content} align="center" tenantStyle />
      </div>
    </div>
  );
}

function StorefrontBannerPopup({ banner, shop, onDismiss }: StorefrontBannerPopupProps) {
  const { theme } = useStorefrontTheme();
  const [open, setOpen] = useState(false);
  const triggeredRef = useRef(false);
  const priorFocusRef = useRef<Element | null>(null);

  useEffect(() => {
    const delayMs = Math.max(0, (banner.delay ?? 0) * 1000);
    const timer = setTimeout(() => {
      if (!triggeredRef.current) {
        triggeredRef.current = true;
        safeSessionSet(shop, banner.id);
        priorFocusRef.current = document.activeElement;
        setOpen(true);
      }
    }, delayMs);
    return () => clearTimeout(timer);
  }, [banner.delay, banner.id, shop]);

  const close = () => {
    setOpen(false);
    safeSessionSet(shop, banner.id);
    onDismiss(banner.id);
  };

  return (
    <Dialog.Root
      open={open}
      onOpenChange={(next) => {
        if (!next) {
          close();
        }
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[100] bg-black/50 data-[state=open]:animate-in data-[state=open]:fade-in" />
        <Dialog.Content
          style={getStorefrontThemeStyle(theme)}
          onCloseAutoFocus={(event) => {
            const prior = priorFocusRef.current;
            if (prior instanceof HTMLElement) {
              event.preventDefault();
              prior.focus({ preventScroll: true });
            }
          }}
          className="fixed left-1/2 top-1/2 z-[100] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 p-4 text-tenant-foreground outline-none data-[state=open]:animate-in data-[state=open]:fade-in data-[state=open]:zoom-in-95 max-sm:p-0"
        >
          <div className="relative max-h-[calc(100vh-4rem)] overflow-auto rounded-3xl border border-tenant-foreground/10 bg-tenant-surface shadow-xl shadow-tenant-foreground/10 max-sm:max-h-[calc(100dvh-2rem)]">
            <Dialog.Close asChild>
              <button
                type="button"
                aria-label="Đóng"
                className="absolute -right-2 -top-2 z-10 rounded-full bg-tenant-surface p-2 text-tenant-foreground shadow-lg ring-1 ring-tenant-foreground/10 transition hover:bg-tenant-background focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary max-sm:right-1 max-sm:top-1 max-sm:flex max-sm:h-11 max-sm:w-11 max-sm:min-w-11 max-sm:items-center max-sm:justify-center max-sm:p-0"
              >
                <X className="h-4 w-4 max-sm:h-5 max-sm:w-5" />
              </button>
            </Dialog.Close>
            <div className="sr-only">
              <Dialog.Title>Thông báo</Dialog.Title>
              <Dialog.Description>Chi tiết chương trình khuyến mãi</Dialog.Description>
            </div>
            <div className="p-4 max-sm:p-2 max-sm:pt-12">
              <BannerContent slide={banner.content} align="center" tenantStyle />
            </div>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
