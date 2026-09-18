"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Store, LayoutDashboard, Sparkles, ShoppingBag, ShieldCheck, Truck, RefreshCw, Headphones } from "lucide-react";
import api, { isTenantHost } from "@/lib/api";
import StoreHeader from "@/components/storefront/StoreHeader";
import ProductCard, { ProductData } from "@/components/storefront/ProductCard";
import CartDrawer from "@/components/storefront/CartDrawer";

export default function Home() {
  const [isTenant, setIsTenant] = useState(false);
  const [tenantInfo, setTenantInfo] = useState<{ id?: string; name?: string } | null>(null);
  const [products, setProducts] = useState<ProductData[]>([]);
  const [categories, setCategories] = useState<Array<{ id: number; name: string; slug: string }>>([]);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [cartOpen, setCartOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const [loading, setLoading] = useState(true);

  // Check tenant context on mount
  useEffect(() => {
    const tenantMode = isTenantHost();
    setIsTenant(tenantMode);

    const loadStorefrontData = async () => {
      try {
        setLoading(true);
        const [infoRes, catRes, prodRes, cartRes] = await Promise.allSettled([
          api.get("/tenant-info"),
          api.get("/categories"),
          api.get("/products"),
          api.get("/cart"),
        ]);

        if (infoRes.status === "fulfilled") {
          setTenantInfo(infoRes.value.data?.tenant || { id: infoRes.value.data?.id, name: infoRes.value.data?.name || "Cửa Hàng" });
          setIsTenant(true);
        }

        if (catRes.status === "fulfilled") {
          setCategories(catRes.value.data?.categories || catRes.value.data || []);
        }

        if (prodRes.status === "fulfilled") {
          const prodData = prodRes.value.data?.products?.data || prodRes.value.data?.products || [];
          setProducts(prodData);
          if (prodData.length > 0) {
            setIsTenant(true);
          }
        }

        if (cartRes.status === "fulfilled") {
          const items = cartRes.value.data?.cart?.items || [];
          const total = items.reduce((acc: number, item: any) => acc + item.quantity, 0);
          setCartCount(total);
        }
      } catch (err) {
        console.error("Storefront initialization error", err);
      } finally {
        setLoading(false);
      }
    };

    loadStorefrontData();
  }, []);

  // Filter products
  const filteredProducts = products.filter((p) => {
    const matchesCategory =
      !selectedCategory || p.category?.slug === selectedCategory;
    const matchesSearch =
      !searchQuery ||
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.brand?.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  // If NOT in tenant storefront mode (Central Platform landing page)
  if (!isTenant && !loading && products.length === 0) {
    return (
      <div className="flex flex-col min-h-screen bg-white">
        <header className="px-6 py-4 flex items-center justify-between border-b border-gray-100">
          <div className="flex items-center gap-2.5 font-bold text-xl text-gray-900">
            <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white shadow-md shadow-blue-500/20">
              <Store className="h-5 w-5" />
            </div>
            <span>Tenantify</span>
          </div>
          <nav className="flex items-center gap-3">
            <Link href="/auth/login" className="text-sm font-medium text-gray-600 hover:text-blue-600 transition-colors px-3 py-1.5">
              Đăng nhập
            </Link>
            <Link
              href="/auth/register"
              className="text-sm font-medium bg-blue-600 text-white px-4 py-2 rounded-xl hover:bg-blue-700 transition-colors shadow-sm shadow-blue-500/20"
            >
              Đăng ký mở shop
            </Link>
          </nav>
        </header>

        <main className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-5xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-100 text-blue-700 text-xs font-semibold mb-8">
            <Sparkles className="w-4 h-4 text-blue-600" />
            Nền tảng E-commerce Multi-Tenant Thế Hệ Mới
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-gray-900 mb-6 leading-tight">
            Tạo website bán hàng độc lập trong{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-blue-600 to-indigo-600">
              60 giây
            </span>
          </h1>

          <p className="text-lg sm:text-xl text-gray-600 max-w-2xl mb-10 leading-relaxed">
            Mỗi cửa hàng một Database Schema & Subdomain riêng biệt, quản lý danh mục đa tầng EAV, kho hàng, giỏ hàng và đơn hàng toàn diện.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 w-full justify-center max-w-md">
            <Link
              href="/auth/register"
              className="flex items-center justify-center gap-2 bg-blue-600 text-white px-8 py-3.5 rounded-xl font-semibold hover:bg-blue-700 transition-all shadow-lg shadow-blue-500/25"
            >
              Bắt đầu miễn phí
              <ArrowRight className="h-4 w-4" />
            </Link>

            <Link
              href="/auth/login"
              className="flex items-center justify-center gap-2 bg-white text-gray-900 border border-gray-200 px-8 py-3.5 rounded-xl font-semibold hover:bg-gray-50 transition-colors"
            >
              <LayoutDashboard className="h-4 w-4 text-gray-500" />
              Trang Quản trị Shop
            </Link>
          </div>
        </main>

        <footer className="py-6 text-center text-gray-400 text-xs border-t border-gray-100">
          <p>© {new Date().getFullYear()} Tenantify Multi-Tenant SaaS Platform. All rights reserved.</p>
        </footer>
      </div>
    );
  }

  // Tenant Storefront View
  return (
    <div className="min-h-screen flex flex-col bg-gray-50/50">
      <StoreHeader
        tenantName={tenantInfo?.name || "Cửa Hàng Trực Tuyến"}
        cartCount={cartCount}
        onOpenCart={() => setCartOpen(true)}
        categories={categories}
        selectedCategory={selectedCategory}
        onSelectCategory={setSelectedCategory}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Store Banner */}
        <div className="relative rounded-3xl overflow-hidden bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 text-white p-8 sm:p-12 shadow-lg shadow-blue-500/10">
          <div className="relative z-10 max-w-2xl space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-md text-xs font-medium">
              <Sparkles className="w-3.5 h-3.5" /> Chào mừng bạn đến với shop
            </span>
            <h2 className="text-3xl sm:text-5xl font-black tracking-tight leading-tight">
              Khám Phá Bộ Sưu Tập Mới Nhất
            </h2>
            <p className="text-blue-100 text-sm sm:text-base">
              Cam kết 100% hàng chính hãng, bảo hành tận tâm, giao hàng toàn quốc nhanh chóng.
            </p>
          </div>
          <div className="absolute -right-10 -bottom-10 w-72 h-72 bg-white/10 rounded-full blur-2xl pointer-events-none" />
        </div>

        {/* Feature Highlights */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="p-4 bg-white rounded-2xl border border-gray-100 shadow-xs flex items-center gap-3">
            <div className="p-2.5 bg-blue-50 text-blue-600 rounded-xl">
              <Truck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-gray-900">Giao hàng nhanh</p>
              <p className="text-[11px] text-gray-400">Toàn quốc 2-3 ngày</p>
            </div>
          </div>
          <div className="p-4 bg-white rounded-2xl border border-gray-100 shadow-xs flex items-center gap-3">
            <div className="p-2.5 bg-indigo-50 text-indigo-600 rounded-xl">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-gray-900">Chính hãng 100%</p>
              <p className="text-[11px] text-gray-400">Bảo hành đầy đủ</p>
            </div>
          </div>
          <div className="p-4 bg-white rounded-2xl border border-gray-100 shadow-xs flex items-center gap-3">
            <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl">
              <RefreshCw className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-gray-900">Đổi trả 7 ngày</p>
              <p className="text-[11px] text-gray-400">Nếu lỗi nhà sản xuất</p>
            </div>
          </div>
          <div className="p-4 bg-white rounded-2xl border border-gray-100 shadow-xs flex items-center gap-3">
            <div className="p-2.5 bg-purple-50 text-purple-600 rounded-xl">
              <Headphones className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-bold text-gray-900">Hỗ trợ 24/7</p>
              <p className="text-[11px] text-gray-400">Tư vấn tận tình</p>
            </div>
          </div>
        </div>

        {/* Catalog Section */}
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-gray-200 pb-4">
            <div>
              <h3 className="text-2xl font-bold text-gray-900">Sản phẩm nổi bật</h3>
              <p className="text-xs text-gray-500 mt-0.5">
                {filteredProducts.length} sản phẩm sẵn sàng giao
              </p>
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {[...Array(8)].map((_, i) => (
                <div key={i} className="bg-white rounded-2xl p-4 border border-gray-100 animate-pulse space-y-3">
                  <div className="aspect-square bg-gray-100 rounded-xl" />
                  <div className="h-4 bg-gray-100 rounded w-3/4" />
                  <div className="h-4 bg-gray-100 rounded w-1/2" />
                </div>
              ))}
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-3xl border border-gray-100 p-8">
              <ShoppingBag className="w-12 h-12 text-gray-300 mx-auto mb-3" />
              <h4 className="font-bold text-gray-800 text-lg">Không tìm thấy sản phẩm nào</h4>
              <p className="text-xs text-gray-400 mt-1">
                Thử chọn danh mục khác hoặc kiểm tra lại từ khóa tìm kiếm.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
              {filteredProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Cart Drawer */}
      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        onCartChange={setCartCount}
      />

      <footer className="bg-white border-t border-gray-100 py-8 mt-12 text-center text-xs text-gray-400">
        <p>© {new Date().getFullYear()} {tenantInfo?.name || "Storefront"}. Powered by Tenantify Multi-Tenant SaaS.</p>
      </footer>
    </div>
  );
}
