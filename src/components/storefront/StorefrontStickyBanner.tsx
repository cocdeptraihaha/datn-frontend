"use client";

import { useState } from "react";
import { X } from "lucide-react";
import BannerContent from "@/page-builder/components/BannerContent";
import { safeSessionGet, safeSessionSet } from "./banner-session";
import type { StorefrontBannerComponentProps } from "./storefront-banner-types";

export default function StorefrontStickyBanner({
  banner,
  shop,
  onDismiss,
}: StorefrontBannerComponentProps) {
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
