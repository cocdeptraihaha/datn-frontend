import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PublishedSitePage } from "@/features/storefront/content/PublishedSitePage";
import { buildPublishedPageMetadata } from "@/features/storefront/content/published-page-metadata";
import { getPublishedSitePage } from "@/page-builder/services/site-pages-server";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ store: string; slug: string }>;
}): Promise<Metadata> {
  const { store, slug } = await params;
  const page = await getPublishedSitePage(slug);

  return buildPublishedPageMetadata(store, page);
}

export default async function PolicyPage({
  params,
}: {
  params: Promise<{ store: string; slug: string }>;
}) {
  const { store, slug } = await params;
  const page = await getPublishedSitePage(slug);

  if (!page) {
    notFound();
  }

  return <PublishedSitePage store={store} page={page} />;
}
