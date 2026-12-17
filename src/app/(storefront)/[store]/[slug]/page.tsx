import type { Metadata } from "next";
import { notFound } from "next/navigation";
import StorefrontPageChrome from "@/components/storefront/StorefrontPageChrome";
import SitePageRenderer from "@/page-builder/renderer/SitePageRenderer";
import { getPublishedSitePage } from "@/page-builder/services/site-pages-server";

const isReservedLayoutSlug = (slug: string) =>
  slug === "collection-layout" || slug === "product-layout" || slug.startsWith("product-layout-");

export async function generateMetadata({
  params,
}: {
  params: Promise<{ store: string; slug: string }>;
}): Promise<Metadata> {
  const { store, slug } = await params;

  if (isReservedLayoutSlug(slug)) {
    return { title: `Không tìm thấy trang - ${store}` };
  }

  const page = await getPublishedSitePage(slug);

  return {
    title: page?.title ? `${page.title} - ${store}` : `Không tìm thấy trang - ${store}`,
    description: page?.title ? `${page.title} tại ${store}.` : undefined,
  };
}

export default async function ContentPage({
  params,
}: {
  params: Promise<{ store: string; slug: string }>;
}) {
  const { store, slug } = await params;

  if (isReservedLayoutSlug(slug)) {
    notFound();
  }

  const page = await getPublishedSitePage(slug);

  if (!page) {
    notFound();
  }

  return (
    <StorefrontPageChrome tenantName={store}>
      <SitePageRenderer data={page.published_data} />
    </StorefrontPageChrome>
  );
}
