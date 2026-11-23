"use client";

import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  Plus,
  Search,
  Package,
  Pencil,
  Trash2,
  Loader2,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import api from "@/lib/api";
import Image from "next/image";
import { formatPrice } from "@/lib/utils";
import { toast } from "sonner";

interface Product {
  id: number;
  name: string;
  slug: string;
  brand: string | null;
  base_price: string | number;
  is_active: boolean;
  category?: { id: number; name: string };
  thumbnail?: { media: { url: string } };
  variants?: Array<{
    id: number;
    sku: string;
    price: string | number;
    stock_quantity: number;
    options_summary?: Record<string, string>;
  }>;
}

export default function AdminProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [categories, setCategories] = useState<Array<{ id: number; name: string }>>([]);

  useEffect(() => {
    const loadCategories = async () => {
      try {
        const res = await api.get("/admin/categories");
        const data = res.data.data || res.data;
        setCategories(Array.isArray(data) ? data : []);
      } catch {
        // Ignore
      }
    };
    loadCategories();
  }, []);

  const fetchProducts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get("/admin/products", {
        params: {
          search: search || undefined,
          category_id: categoryFilter || undefined,
        },
      });
      const data = res.data.data || res.data;
      setProducts(Array.isArray(data) ? data : []);
    } catch {
      toast.error("Không thể tải danh sách sản phẩm");
    } finally {
      setLoading(false);
    }
  }, [search, categoryFilter]);

  useEffect(() => {
    const load = async () => {
      await fetchProducts();
    };
    load();
  }, [fetchProducts]);

  const handleDelete = async (id: number) => {
    if (!confirm("Bạn có chắc chắn muốn xóa sản phẩm này cùng toàn bộ biến thể?"))
      return;

    try {
      await api.delete(`/admin/products/${id}`);
      toast.success("Xóa sản phẩm thành công");
      fetchProducts();
    } catch {
      toast.error("Không thể xóa sản phẩm");
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sản phẩm & Biến thể</h1>
          <p className="text-sm text-slate-500 mt-1">
            Quản lý danh mục hàng hóa, giá bán, SKU và lượng hàng trong kho.
          </p>
        </div>
        <Link
          href="/admin/products/new"
          className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors"
        >
          <Plus className="h-4 w-4" />
          Thêm sản phẩm
        </Link>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {/* Filters */}
        <div className="p-4 border-b border-slate-200 flex flex-col sm:flex-row gap-3 items-center justify-between">
          <div className="relative w-full sm:max-w-md">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Tìm theo tên sản phẩm, thương hiệu, mã SKU..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white text-slate-900"
            />
          </div>

          <div className="w-full sm:w-auto flex items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 bg-white text-slate-900"
            >
              <option value="">Tất cả danh mục</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-8 w-8 text-indigo-600 animate-spin" />
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-16 px-4">
            <Package className="h-12 w-12 text-slate-300 mx-auto mb-3" />
            <p className="text-slate-600 font-medium">Chưa có sản phẩm nào</p>
            <p className="text-xs text-slate-400 mt-1">
              Bấm &quot;Thêm sản phẩm&quot; để tạo sản phẩm đầu tiên cho shop.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500 font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-6 py-3">Sản phẩm</th>
                  <th className="px-6 py-3">Danh mục / Thương hiệu</th>
                  <th className="px-6 py-3">Giá cơ bản</th>
                  <th className="px-6 py-3">Biến thể SKU</th>
                  <th className="px-6 py-3">Trạng thái</th>
                  <th className="px-6 py-3 text-right">Hành động</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {products.map((prod) => (
                  <tr key={prod.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden relative">
                          {prod.thumbnail?.media?.url ? (
                            <Image
                              src={prod.thumbnail.media.url}
                              alt={prod.name}
                              fill
                              sizes="40px"
                              className="object-cover"
                            />
                          ) : (
                            <Package className="h-5 w-5 text-slate-400" />
                          )}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-900 leading-tight">
                            {prod.name}
                          </div>
                          <div className="text-xs text-slate-400 font-mono mt-0.5">
                            {prod.slug}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      <div className="space-y-1">
                        {prod.category && (
                          <span className="inline-block px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-xs">
                            {prod.category.name}
                          </span>
                        )}
                        {prod.brand && (
                          <div className="text-xs text-slate-500 font-medium">
                            Thương hiệu: {prod.brand}
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="px-6 py-4 font-semibold text-slate-900">
                      {formatPrice(prod.base_price)}
                    </td>

                    <td className="px-6 py-4">
                      <div className="space-y-1">
                        <div className="text-xs font-semibold text-slate-700">
                          {prod.variants?.length || 0} biến thể
                        </div>
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {prod.variants?.slice(0, 3).map((v) => (
                            <span
                              key={v.id}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 bg-indigo-50 border border-indigo-200 text-indigo-700 rounded text-[11px] font-mono"
                              title={`Tồn kho: ${v.stock_quantity}`}
                            >
                              {v.sku} ({v.stock_quantity})
                            </span>
                          ))}
                          {(prod.variants?.length || 0) > 3 && (
                            <span className="text-[11px] text-slate-400">
                              +{(prod.variants?.length || 0) - 3} nữa
                            </span>
                          )}
                        </div>
                      </div>
                    </td>

                    <td className="px-6 py-4">
                      {prod.is_active ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-emerald-50 text-emerald-700 border border-emerald-200">
                          <CheckCircle2 className="h-3 w-3" /> Đang bán
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
                          <XCircle className="h-3 w-3" /> Ẩn
                        </span>
                      )}
                    </td>

                    <td className="px-6 py-4">
                      <div className="flex items-center justify-end gap-1">
                        <Link
                          href={`/admin/products/${prod.id}`}
                          className="p-1.5 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50 rounded-md transition-colors"
                          title="Chỉnh sửa sản phẩm"
                        >
                          <Pencil className="h-4 w-4" />
                        </Link>
                        <button
                          onClick={() => handleDelete(prod.id)}
                          className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                          title="Xóa sản phẩm"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
