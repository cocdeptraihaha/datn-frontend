import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublishedSitePage } from "@/features/storefront/content/PublishedSitePage";
import { buildPublishedPageMetadata } from "@/features/storefront/content/published-page-metadata";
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
    return buildPublishedPageMetadata(store, null);
  }

  const page = await getPublishedSitePage(slug);

  return buildPublishedPageMetadata(store, page);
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

  return <PublishedSitePage store={store} page={page} />;
}
