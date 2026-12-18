import { validateSitePageDraftData } from "@/page-builder/site-page-schema";
import type { PublicSitePage } from "@/page-builder/types";

const hasZonesContent = (zones: unknown): boolean => {
  if (!zones || typeof zones !== "object" || Array.isArray(zones)) {
    return false;
  }
  return Object.values(zones as Record<string, unknown>).some(
    (blocks) => Array.isArray(blocks) && blocks.length > 0,
  );
};

export const isUsableLayoutPage = (page: PublicSitePage | null): boolean => {
  if (!page || !page.published_data) {
    return false;
  }

  const data = page.published_data;
  const hasContent = Array.isArray(data.content) && data.content.length > 0;
  const hasZones = hasZonesContent((data as { zones?: unknown }).zones);

  if (!hasContent && !hasZones) {
    return false;
  }

  return validateSitePageDraftData(data).valid;
};
