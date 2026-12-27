"use client";

import { useMemo, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { unwrapData, unwrapList } from "@/lib/apiEnvelope";
import { useCartQuery } from "@/features/cart/queries";
import { useCategoriesQuery, useTenantInfoQuery } from "@/features/catalog/queries";
import StoreHeader from "@/components/storefront/StoreHeader";
import CartDrawer from "@/components/storefront/CartDrawer";
import StorefrontBanners from "@/components/storefront/StorefrontBanners";
import StorefrontFooter from "@/components/storefront/StorefrontFooter";
import { useStorefrontTheme } from "@/components/storefront/StorefrontThemeProvider";
import { cartItemCount } from "@/features/storefront/cart/cart-math";

type StorefrontPageChromeProps = {
  children: React.ReactNode;
  tenantName: string;
};

export default function StorefrontPageChrome({
  children,
  tenantName,
}: StorefrontPageChromeProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [cartOpen, setCartOpen] = useState(false);
  const selectedCategory = pathname.startsWith("/collections/")
    ? pathname.split("/collections/")[1]?.split("/")[0] ?? ""
    : "";

  const { banners } = useStorefrontTheme();

  const cartQuery = useCartQuery();
  const cartCount = cartItemCount(
    unwrapData<{ items?: { quantity: number }[] }>(cartQuery.data)?.items ?? [],
  );

  const infoQuery = useTenantInfoQuery();
  const info =
    unwrapData<{
      name?: string;
      store_name?: string;
      logo_url?: string | null;
      tenant?: string;
      tenant_id?: string;
    }>(infoQuery.data) ?? {};
  const storeName: string = info.name || info.store_name || info.tenant || info.tenant_id || tenantName;

  const categoriesQuery = useCategoriesQuery();
  const categories: Array<{ id: number; name: string; slug: string }> =
    unwrapList<{ id: number; name: string; slug: string }>(categoriesQuery.data);

  const footerBanners = useMemo(
    () => banners.filter((banner) => banner.placement === "footer"),
    [banners],
  );

  return (
    <div className="sf-canvas flex min-h-screen flex-col">
      <StoreHeader
        tenantName={storeName}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        categories={categories}
        selectedCategory={selectedCategory}
        onSelectCategory={(slug) => router.push(slug ? `/collections/${slug}` : "/collections/all")}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-10 lg:px-8 max-sm:py-4">
        {children}
      </main>

      {footerBanners.length > 0 ? (
        <div className="mx-auto w-full max-w-7xl px-4 pb-6 sm:px-6 sm:pb-10 lg:px-8 max-sm:pb-4">
          <StorefrontBanners placement="footer" banners={footerBanners} shop={tenantName} />
        </div>
      ) : null}

      <StorefrontFooter storeName={storeName} logoUrl={info.logo_url} />

      <CartDrawer isOpen={cartOpen} onClose={() => setCartOpen(false)} />
    </div>
  );
}
