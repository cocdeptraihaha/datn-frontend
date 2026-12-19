import StorefrontPageChrome from "@/components/storefront/StorefrontPageChrome";
import SitePageRenderer from "@/page-builder/renderer/SitePageRenderer";
import type { PublicSitePage } from "@/page-builder/types";

export function PublishedSitePage({
  store,
  page,
}: {
  store: string;
  page: PublicSitePage;
}) {
  return (
    <StorefrontPageChrome tenantName={store}>
      <SitePageRenderer data={page.published_data} />
    </StorefrontPageChrome>
  );
}
