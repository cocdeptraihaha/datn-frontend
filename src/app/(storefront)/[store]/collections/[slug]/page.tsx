import type { Metadata } from "next";
import StorefrontPageChrome from "@/components/storefront/StorefrontPageChrome";
import SitePageRenderer from "@/page-builder/renderer/SitePageRenderer";
import { CollectionLayoutProvider } from "@/page-builder/product/collection-context";
import {
  getPublishedSitePage,
  isUsableLayoutPage,
} from "@/page-builder/services/site-pages-server";
import CollectionFallbackPage from "./CollectionFallbackPage";

const COLLECTION_LAYOUT_SLUG = "collection-layout";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ store: string; slug: string }>;
}): Promise<Metadata> {
  const { store, slug } = await params;
  const layout = await getPublishedSitePage(COLLECTION_LAYOUT_SLUG);

  if (isUsableLayoutPage(layout) && layout) {
    return {
      title: layout.title ? `${layout.title} - ${store}` : `Bộ sưu tập - ${store}`,
      description: `Khám phá bộ sưu tập ${slug} tại ${store}.`,
    };
  }

  return {
    title: `Bộ sưu tập - ${store}`,
    description: `Khám phá sản phẩm tại ${store}.`,
  };
}

export default async function CollectionPage({
  params,
}: {
  params: Promise<{ store: string; slug: string }>;
}) {
  const { store, slug } = await params;
  const layout = await getPublishedSitePage(COLLECTION_LAYOUT_SLUG);

  if (isUsableLayoutPage(layout) && layout) {
    return (
      <StorefrontPageChrome tenantName={store}>
        <CollectionLayoutProvider collectionSlug={slug}>
          <SitePageRenderer data={layout.published_data} />
        </CollectionLayoutProvider>
      </StorefrontPageChrome>
    );
  }

  return <CollectionFallbackPage store={store} slug={slug} />;
}
