import type { Metadata } from "next";
import StorefrontPageChrome from "@/components/storefront/StorefrontPageChrome";
import StorefrontFallback from "@/components/storefront/StorefrontFallback";
import SitePageRenderer from "@/page-builder/renderer/SitePageRenderer";
import type { SitePageData } from "@/page-builder/types";
import { getPublishedSitePage } from "@/page-builder/services/site-pages-server";

type SiteBlock = SitePageData["content"][number];

/**
 * Merchandising rule for the shop home: the category rail always sits directly
 * above the featured products, whatever order the page builder saved.
 */
function categoriesBeforeProducts(content: SiteBlock[]): SiteBlock[] {
  const productIndex = content.findIndex((block) => block.type === "ProductGrid");
  const categoryIndex = content.findIndex((block) => block.type === "CategoryGrid");

  if (productIndex === -1 || categoryIndex === -1 || categoryIndex < productIndex) {
    return content;
  }

  const categoryBlock = content[categoryIndex];
  const rest = content.filter((_, index) => index !== categoryIndex);
  const target = rest.findIndex((block) => block.type === "ProductGrid");

  return [...rest.slice(0, target), categoryBlock, ...rest.slice(target)];
}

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
  const content = page ? categoriesBeforeProducts(page.published_data.content) : null;

  return (
    <StorefrontPageChrome tenantName={store}>
      {page && content ? (
        <SitePageRenderer data={{ ...page.published_data, content }} />
      ) : (
        <StorefrontFallback tenantName={store} />
      )}
    </StorefrontPageChrome>
  );
}
