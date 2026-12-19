"use client";

import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import BannerContent from "@/page-builder/components/BannerContent";
import { useStorefrontTheme } from "./StorefrontThemeProvider";
import { getStorefrontThemeStyle } from "@/lib/storefront-theme";
import { safeSessionSet } from "./banner-session";
import type { StorefrontBannerComponentProps } from "./storefront-banner-types";

export default function StorefrontBannerPopup({
  banner,
  shop,
  onDismiss,
}: StorefrontBannerComponentProps) {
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
