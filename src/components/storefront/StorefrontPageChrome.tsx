"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Store } from "lucide-react";
import { unwrapData, unwrapList } from "@/lib/apiEnvelope";
import { useCartQuery, useCategoriesQuery, useTenantInfoQuery } from "@/lib/queries";
import StoreHeader from "@/components/storefront/StoreHeader";
import CartDrawer from "@/components/storefront/CartDrawer";
import StorefrontBanners from "@/components/storefront/StorefrontBanners";
import { useStorefrontTheme } from "@/components/storefront/StorefrontThemeProvider";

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

  // Shared with the drawer and header badge so a single request keeps the
  // whole page shell in sync.
  const cartQuery = useCartQuery();
  const cartCount: number = (unwrapData<{ items?: { quantity: number }[] }>(cartQuery.data)?.items ?? []).reduce(
    (total: number, item: { quantity: number }) => total + item.quantity,
    0,
  );

  const infoQuery = useTenantInfoQuery();
  const info =
    unwrapData<{
      name?: string;
      store_name?: string;
      tenant?: string;
      tenant_id?: string;
    }>(infoQuery.data) ?? {};
  const storeName: string = info.name || info.tenant || info.tenant_id || tenantName;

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

      <footer className="mt-16 border-t border-tenant-foreground/10 bg-tenant-surface max-sm:mt-10">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8 max-sm:py-8">
          <div className="flex flex-col items-center gap-5 text-center">
            <span className="flex max-w-full min-w-0 items-center gap-2 text-base font-bold tracking-tight text-tenant-foreground">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-tenant-primary text-tenant-primary-foreground">
                <Store className="h-4 w-4" />
              </span>
              <span className="min-w-0 break-words">{storeName}</span>
            </span>
            <p className="max-w-md text-sm sf-muted">
              Mua sắm trực tuyến với giao hàng toàn quốc và chính sách đổi trả minh bạch.
            </p>
            <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm font-medium text-tenant-foreground/80 max-sm:gap-x-4 max-sm:gap-y-1">
              <Link href="/about" className="transition-colors hover:text-tenant-foreground hover:underline underline-offset-2 max-sm:inline-flex max-sm:min-h-11 max-sm:items-center max-sm:px-1">
                Giới thiệu
              </Link>
              <Link href="/contact" className="transition-colors hover:text-tenant-foreground hover:underline underline-offset-2 max-sm:inline-flex max-sm:min-h-11 max-sm:items-center max-sm:px-1">
                Liên hệ
              </Link>
              <Link
                href="/policies/shipping-policy"
                className="transition-colors hover:text-tenant-foreground hover:underline underline-offset-2 max-sm:inline-flex max-sm:min-h-11 max-sm:items-center max-sm:px-1"
              >
                Giao hàng
              </Link>
              <Link
                href="/policies/return-policy"
                className="transition-colors hover:text-tenant-foreground hover:underline underline-offset-2 max-sm:inline-flex max-sm:min-h-11 max-sm:items-center max-sm:px-1"
              >
                Đổi trả
              </Link>
              <Link
                href="/policies/privacy-policy"
                className="transition-colors hover:text-tenant-foreground hover:underline underline-offset-2 max-sm:inline-flex max-sm:min-h-11 max-sm:items-center max-sm:px-1"
              >
                Bảo mật
              </Link>
            </nav>
          </div>
          <p className="mt-8 break-words border-t border-tenant-foreground/10 pt-6 text-center text-xs sf-muted max-sm:mt-6 max-sm:pt-4 max-sm:text-sm">
            © {new Date().getFullYear()} {storeName}. Powered by Tenantify Multi-Tenant SaaS.
          </p>
        </div>
      </footer>

      <CartDrawer isOpen={cartOpen} onClose={() => setCartOpen(false)} />
    </div>
  );
}
