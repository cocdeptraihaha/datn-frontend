import type { Metadata } from "next";
import type { PublicSitePage } from "@/page-builder/types";

export function buildPublishedPageMetadata(
  store: string,
  page: PublicSitePage | null,
): Metadata {
  return {
    title: page?.title ? `${page.title} - ${store}` : `Không tìm thấy trang - ${store}`,
    description: page?.title ? `${page.title} tại ${store}.` : undefined,
  };
}
