"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Command } from "cmdk";
import { Search, Package, ArrowRight, X, Loader2 } from "lucide-react";
import api from "@/lib/api";

interface ProductItem {
  id: number;
  name: string;
  slug: string;
  brand?: string | null;
  base_price: string | number;
  category?: { id: number; name: string; slug: string } | null;
}

const formatPrice = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
}).format;

export function CommandPalette({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(false);

  // Handle keyboard shortcut (Cmd+K or Ctrl+K)
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        if (isOpen) onClose();
        else onClose(); // In a real app we'd toggle, but here it's managed by parent
      }
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [isOpen, onClose]);

  // Load real products the first time the palette opens.
  useEffect(() => {
    if (!isOpen || products.length > 0) return;

    let active = true;

    const load = async () => {
      setLoading(true);
      try {
        const res = await api.get("/products", { params: { per_page: 50 } });
        const list = res.data?.products?.data ?? res.data?.products ?? [];
        if (active) setProducts(Array.isArray(list) ? list : []);
      } catch (error) {
        console.error("Failed to load products for search", error);
        if (active) setProducts([]);
      } finally {
        if (active) setLoading(false);
      }
    };

    load();

    return () => {
      active = false;
    };
  }, [isOpen, products.length]);

  if (!isOpen) return null;

  const term = query.toLowerCase();
  const filteredProducts =
    term === ""
      ? products
      : products.filter(
          (product) =>
            product.name.toLowerCase().includes(term) ||
            (product.brand ?? "").toLowerCase().includes(term) ||
            (product.category?.name ?? "").toLowerCase().includes(term)
        );

  const handleSelect = (product: ProductItem) => {
    onClose();
    setQuery("");
    router.push(`/products/${product.slug || product.id}`);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-gray-950/50 backdrop-blur-sm animate-in fade-in duration-200" onClick={onClose}>
      <Command
        className="w-full max-w-2xl bg-white dark:bg-gray-900 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-800 overflow-hidden animate-in zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
        shouldFilter={false} // We do manual filtering
      >
        <div className="flex items-center border-b border-gray-100 dark:border-gray-800 px-4">
          <Search className="w-5 h-5 text-gray-400 shrink-0" />
          <Command.Input
            value={query}
            onValueChange={setQuery}
            autoFocus
            placeholder="Tìm kiếm sản phẩm, danh mục..."
            className="flex-1 w-full bg-transparent border-0 py-4 px-3 text-sm text-gray-900 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-0"
          />
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-gray-400 hover:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <Command.List className="max-h-[60vh] overflow-y-auto p-2 scrollbar-thin">
          {loading ? (
            <div className="py-12 flex items-center justify-center">
              <Loader2 className="w-5 h-5 text-gray-400 animate-spin" />
            </div>
          ) : (
            <>
              <Command.Empty className="py-12 text-center text-sm text-gray-500 dark:text-gray-400">
                {products.length === 0
                  ? "Không có dữ liệu"
                  : `Không tìm thấy kết quả nào cho "${query}"`}
              </Command.Empty>

              <Command.Group heading="Sản phẩm" className="text-xs font-medium text-gray-500 dark:text-gray-400 px-2 py-2">
                {filteredProducts.map((product) => (
                  <Command.Item
                    key={product.id}
                    onSelect={() => handleSelect(product)}
                    className="flex items-center gap-3 px-3 py-3 text-sm text-gray-700 dark:text-gray-200 rounded-lg cursor-pointer aria-selected:bg-tenant-primary aria-selected:text-white group transition-colors mt-1"
                  >
                    <div className="w-8 h-8 rounded-md bg-gray-100 dark:bg-gray-800 flex items-center justify-center group-aria-selected:bg-white/20">
                      <Package className="w-4 h-4" />
                    </div>
                    <div className="flex-1 flex flex-col">
                      <span className="font-medium group-aria-selected:text-white">{product.name}</span>
                      <span className="text-xs text-gray-500 group-aria-selected:text-white/80">
                        {product.category?.name || product.brand || ""}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold group-aria-selected:text-white">
                        {formatPrice(Number(product.base_price))}
                      </span>
                      <ArrowRight className="w-4 h-4 text-gray-400 group-aria-selected:text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                  </Command.Item>
                ))}
              </Command.Group>
            </>
          )}
        </Command.List>

        <div className="border-t border-gray-100 dark:border-gray-800 px-4 py-3 bg-gray-50 dark:bg-gray-900/50 flex items-center justify-between text-xs text-gray-500">
          <div className="flex items-center gap-2">
            <span>Sử dụng</span>
            <kbd className="px-2 py-0.5 rounded-md bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 font-sans shadow-sm text-[10px]">↑↓</kbd>
            <span>để điều hướng</span>
          </div>
          <div className="flex items-center gap-2">
            <kbd className="px-2 py-0.5 rounded-md bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 font-sans shadow-sm text-[10px]">Esc</kbd>
            <span>để đóng</span>
          </div>
        </div>
      </Command>
    </div>
  );
}
