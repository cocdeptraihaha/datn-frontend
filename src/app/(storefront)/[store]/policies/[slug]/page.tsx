import type { Metadata } from "next";
import { notFound } from "next/navigation";
import StorefrontPageChrome from "@/components/storefront/StorefrontPageChrome";
import SitePageRenderer from "@/page-builder/renderer/SitePageRenderer";
import { getPublishedSitePage } from "@/page-builder/services/site-pages-server";

const POLICY_SLUGS = new Set(["shipping-policy", "return-policy", "privacy-policy"]);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ store: string; slug: string }>;
}): Promise<Metadata> {
  const { store, slug } = await params;

  if (!POLICY_SLUGS.has(slug)) {
    return { title: `Không tìm thấy trang - ${store}` };
  }

  const page = await getPublishedSitePage(slug);

  return {
    title: page?.title ? `${page.title} - ${store}` : `Không tìm thấy trang - ${store}`,
    description: page?.title ? `${page.title} tại ${store}.` : undefined,
  };
}

export default async function PolicyPage({
  params,
}: {
  params: Promise<{ store: string; slug: string }>;
}) {
  const { store, slug } = await params;

  if (!POLICY_SLUGS.has(slug)) {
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
