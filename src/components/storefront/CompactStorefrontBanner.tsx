"use client";

import Link from "next/link";
import { safeHref, isExternalHref } from "@/page-builder/components/links";
import type { CampaignSlide } from "@/page-builder/types";

export type CompactStorefrontBannerProps = {
  content: CampaignSlide;
};

export default function CompactStorefrontBanner({ content }: CompactStorefrontBannerProps) {
  const title = content.title ?? "";
  const eyebrow = content.eyebrow ?? "";
  const ctaLabel = content.ctaLabel ?? "";
  const ctaHref = safeHref(content.ctaHref);
  const label = [eyebrow, title].filter(Boolean).join(" · ") || "Thông báo";
  const hasCta = ctaHref != null && Boolean(ctaLabel);

  return (
    <div
      className={`bg-tenant-primary px-4 py-2 text-center text-sm text-tenant-primary-foreground max-sm:flex max-sm:min-h-11 max-sm:items-center max-sm:justify-center max-sm:text-sm ${
        hasCta ? "max-sm:py-0" : "max-sm:py-2.5"
      }`}
    >
      <span className="inline-flex min-w-0 max-w-full flex-wrap items-center justify-center gap-x-2 gap-y-1 break-words">
        <span className="min-w-0 max-w-full break-words">{label}</span>
        {hasCta ? (
          isExternalHref(ctaHref) ? (
            <a
              href={ctaHref}
              rel="noopener noreferrer"
              className="inline-flex items-center font-semibold underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-primary max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center"
            >
              {ctaLabel}
            </a>
          ) : (
            <Link
              href={ctaHref}
              className="inline-flex items-center font-semibold underline underline-offset-2 outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary-foreground focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-primary max-sm:min-h-11 max-sm:min-w-11 max-sm:justify-center"
            >
              {ctaLabel}
            </Link>
          )
        ) : null}
      </span>
    </div>
  );
}
