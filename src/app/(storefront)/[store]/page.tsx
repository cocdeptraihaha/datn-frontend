import type { Metadata } from "next";
import StorefrontPageChrome from "@/components/storefront/StorefrontPageChrome";
import StorefrontFallback from "@/components/storefront/StorefrontFallback";
import SitePageRenderer from "@/page-builder/renderer/SitePageRenderer";
import { getPublishedSitePage } from "@/page-builder/services/site-pages-server";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ store: string }>;
}): Promise<Metadata> {
  const { store } = await params;
  const page = await getPublishedSitePage("home");

  return {
    title: page?.title ? `${page.title} - ${store}` : `${store} - Cửa hàng trực tuyến`,
    description: page?.title
      ? `Khám phá ${page.title} tại ${store}.`
      : `Khám phá sản phẩm tại ${store}.`,
  };
}

export default async function Home({
  params,
}: {
  params: Promise<{ store: string }>;
}) {
  const { store } = await params;
  const page = await getPublishedSitePage("home");

  return (
    <StorefrontPageChrome tenantName={store}>
      {page ? (
        <SitePageRenderer data={page.published_data} />
      ) : (
        <StorefrontFallback tenantName={store} />
      )}
    </StorefrontPageChrome>
  );
}
