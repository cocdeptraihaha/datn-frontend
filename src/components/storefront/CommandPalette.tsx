"use client";

import { useEffect, useState } from "react";
import { Command } from "cmdk";
import { Search, Package, ArrowRight, X } from "lucide-react";

// Mock data for products
const MOCK_PRODUCTS = [
  { id: 1, name: "Premium Wireless Headphones", category: "Electronics", price: "$299" },
  { id: 2, name: "Ergonomic Office Chair", category: "Furniture", price: "$199" },
  { id: 3, name: "Mechanical Keyboard", category: "Electronics", price: "$149" },
  { id: 4, name: "Stainless Steel Water Bottle", category: "Accessories", price: "$35" },
  { id: 5, name: "Running Shoes", category: "Apparel", price: "$120" },
  { id: 6, name: "Minimalist Watch", category: "Accessories", price: "$85" },
  { id: 7, name: "Smart Fitness Tracker", category: "Electronics", price: "$150" },
  { id: 8, name: "Organic Cotton T-Shirt", category: "Apparel", price: "$25" },
];

export function CommandPalette({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [query, setQuery] = useState("");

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

  if (!isOpen) return null;

  const filteredProducts = query === ""
    ? MOCK_PRODUCTS
    : MOCK_PRODUCTS.filter(product =>
        product.name.toLowerCase().includes(query.toLowerCase()) ||
        product.category.toLowerCase().includes(query.toLowerCase())
      );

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
          <Command.Empty className="py-12 text-center text-sm text-gray-500 dark:text-gray-400">
            Không tìm thấy kết quả nào cho &quot;{query}&quot;
          </Command.Empty>

          <Command.Group heading="Sản phẩm nổi bật" className="text-xs font-medium text-gray-500 dark:text-gray-400 px-2 py-2">
            {filteredProducts.map((product) => (
              <Command.Item
                key={product.id}
                onSelect={() => {
                  console.log("Selected:", product);
                  onClose();
                }}
                className="flex items-center gap-3 px-3 py-3 text-sm text-gray-700 dark:text-gray-200 rounded-lg cursor-pointer aria-selected:bg-tenant-primary aria-selected:text-white group transition-colors mt-1"
              >
                <div className="w-8 h-8 rounded-md bg-gray-100 dark:bg-gray-800 flex items-center justify-center group-aria-selected:bg-white/20">
                  <Package className="w-4 h-4" />
                </div>
                <div className="flex-1 flex flex-col">
                  <span className="font-medium group-aria-selected:text-white">{product.name}</span>
                  <span className="text-xs text-gray-500 group-aria-selected:text-white/80">{product.category}</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold group-aria-selected:text-white">{product.price}</span>
                  <ArrowRight className="w-4 h-4 text-gray-400 group-aria-selected:text-white opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
              </Command.Item>
            ))}
          </Command.Group>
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