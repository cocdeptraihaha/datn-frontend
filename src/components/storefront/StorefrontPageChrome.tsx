"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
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
    <div className="flex min-h-screen flex-col bg-gray-50/50 transition-colors dark:bg-gray-950">
      <StoreHeader
        tenantName={storeName}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        categories={categories}
        selectedCategory={selectedCategory}
        onSelectCategory={(slug) => router.push(slug ? `/collections/${slug}` : "/collections/all")}
      />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">{children}</main>

      <footer className="mt-12 border-t border-gray-100 bg-white py-8 text-center text-xs text-gray-400 dark:border-gray-800 dark:bg-gray-950 dark:text-gray-500">
        <nav className="mb-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-gray-500 dark:text-gray-400">
          <Link href="/about" className="hover:text-indigo-600">
            Giới thiệu
          </Link>
          <Link href="/contact" className="hover:text-indigo-600">
            Liên hệ
          </Link>
          <Link href="/policies/shipping-policy" className="hover:text-indigo-600">
            Giao hàng
          </Link>
          <Link href="/policies/return-policy" className="hover:text-indigo-600">
            Đổi trả
          </Link>
          <Link href="/policies/privacy-policy" className="hover:text-indigo-600">
            Bảo mật
          </Link>
        </nav>
        <p>
          © {new Date().getFullYear()} {storeName}. Powered by Tenantify Multi-Tenant SaaS.
        </p>
      </footer>

      <CartDrawer isOpen={cartOpen} onClose={() => setCartOpen(false)} onCartChange={setCartCount} />
    </div>
  );
}
