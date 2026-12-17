import type { Metadata } from "next";
import StorefrontPageChrome from "@/components/storefront/StorefrontPageChrome";
import SitePageRenderer from "@/page-builder/renderer/SitePageRenderer";
import { ProductLayoutProvider } from "@/page-builder/product/product-context";
import {
  getPublishedProductLayout,
  isUsableLayoutPage,
} from "@/page-builder/services/site-pages-server";
import ProductDetailFallback from "./ProductDetailFallback";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ store: string; identifier: string }>;
}): Promise<Metadata> {
  const { store, identifier } = await params;
  const layout = await getPublishedProductLayout(identifier);

  if (isUsableLayoutPage(layout) && layout) {
    return {
      title: layout.title ? `${layout.title} - ${store}` : `Sản phẩm - ${store}`,
      description: `Khám phá sản phẩm tại ${store}.`,
    };
  }

  return {
    title: `Sản phẩm - ${store}`,
    description: `Mua sắm sản phẩm chính hãng tại ${store}.`,
  };
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ store: string; identifier: string }>;
}) {
  const { store, identifier } = await params;
  const layout = await getPublishedProductLayout(identifier);

  if (isUsableLayoutPage(layout) && layout) {
    return (
      <StorefrontPageChrome tenantName={store}>
        <ProductLayoutProvider identifier={identifier} mode="storefront">
          <SitePageRenderer data={layout.published_data} />
        </ProductLayoutProvider>
      </StorefrontPageChrome>
    );
  }

  return <ProductDetailFallback identifier={identifier} />;
}
