"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Store } from "lucide-react";
import api from "@/lib/api";
import StoreHeader from "@/components/storefront/StoreHeader";
import CartDrawer from "@/components/storefront/CartDrawer";

type StorefrontPageChromeProps = {
  children: React.ReactNode;
  tenantName: string;
};

export default function StorefrontPageChrome({ children, tenantName }: StorefrontPageChromeProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [storeName, setStoreName] = useState(tenantName);
  const [categories, setCategories] = useState<Array<{ id: number; name: string; slug: string }>>([]);
  const [cartOpen, setCartOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const selectedCategory = pathname.startsWith("/collections/")
    ? pathname.split("/collections/")[1]?.split("/")[0] ?? ""
    : "";

  useEffect(() => {
    let active = true;

    const load = async () => {
      const [infoRes, categoriesRes] = await Promise.allSettled([
        api.get("/tenant-info"),
        api.get("/categories"),
      ]);

      if (!active) return;

      if (infoRes.status === "fulfilled") {
        const info = infoRes.value.data ?? {};
        setStoreName(info.name || info.tenant || info.tenant_id || tenantName);
      }

      if (categoriesRes.status === "fulfilled") {
        const rows = categoriesRes.value.data?.categories || categoriesRes.value.data || [];
        setCategories(Array.isArray(rows) ? rows : []);
      }
    };

    // Cart is intentionally loaded separately so the hero and page content
    // are not blocked by the cart request.
    const loadCart = async () => {
      try {
        const res = await api.get("/cart");
        const items = res.data?.cart?.items || [];
        if (active) {
          setCartCount(items.reduce((total: number, item: { quantity: number }) => total + item.quantity, 0));
        }
      } catch {
        // Cart is optional for the initial page shell.
      }
    };

    load();
    loadCart();

    return () => {
      active = false;
    };
  }, [tenantName]);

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

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
        {children}
      </main>

      <footer className="mt-16 border-t border-slate-200/70 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          <div className="flex flex-col items-center gap-5 text-center">
            <span className="flex items-center gap-2 text-base font-bold tracking-tight text-slate-900">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-tenant-primary text-white">
                <Store className="h-4 w-4" />
              </span>
              {storeName}
            </span>
            <p className="max-w-md text-sm text-slate-500">
              Mua sắm trực tuyến với giao hàng toàn quốc và chính sách đổi trả minh bạch.
            </p>
            <nav className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm font-medium text-slate-600">
              <Link href="/about" className="transition-colors hover:text-tenant-primary">
                Giới thiệu
              </Link>
              <Link href="/contact" className="transition-colors hover:text-tenant-primary">
                Liên hệ
              </Link>
              <Link
                href="/policies/shipping-policy"
                className="transition-colors hover:text-tenant-primary"
              >
                Giao hàng
              </Link>
              <Link
                href="/policies/return-policy"
                className="transition-colors hover:text-tenant-primary"
              >
                Đổi trả
              </Link>
              <Link
                href="/policies/privacy-policy"
                className="transition-colors hover:text-tenant-primary"
              >
                Bảo mật
              </Link>
            </nav>
          </div>
          <p className="mt-8 border-t border-slate-100 pt-6 text-center text-xs text-slate-400">
            © {new Date().getFullYear()} {storeName}. Powered by Tenantify Multi-Tenant SaaS.
          </p>
        </div>
      </footer>

      <CartDrawer isOpen={cartOpen} onClose={() => setCartOpen(false)} onCartChange={setCartCount} />
    </div>
  );
}
