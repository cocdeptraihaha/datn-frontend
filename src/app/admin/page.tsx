"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Package,
  FolderTree,
  Sliders,
  Image as ImageIcon,
  ArrowUpRight,
  TrendingUp,
  Loader2,
} from "lucide-react";
import api from "@/lib/api";

export default function AdminDashboardPage() {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    productsCount: 0,
    categoriesCount: 0,
    attributesCount: 0,
    mediaCount: 0,
  });

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const [prodsRes, catsRes, attrsRes, mediaRes] = await Promise.allSettled([
        api.get("/admin/products"),
        api.get("/admin/categories"),
        api.get("/admin/attributes"),
        api.get("/admin/media"),
      ]);

      setStats({
        productsCount:
          prodsRes.status === "fulfilled"
            ? prodsRes.value.data.total ?? prodsRes.value.data.products?.length ?? 0
            : 0,
        categoriesCount:
          catsRes.status === "fulfilled"
            ? catsRes.value.data.total ?? catsRes.value.data.length ?? 0
            : 0,
        attributesCount:
          attrsRes.status === "fulfilled" ? attrsRes.value.data.length ?? 0 : 0,
        mediaCount:
          mediaRes.status === "fulfilled"
            ? mediaRes.value.data.total ?? mediaRes.value.data.length ?? 0
            : 0,
      });
    } catch {
      // Ignore
    } finally {
      setLoading(false);
    }
  };

  const statCards = [
    {
      title: "Sản phẩm",
      value: stats.productsCount,
      icon: Package,
      href: "/admin/products",
      color: "bg-blue-500",
    },
    {
      title: "Danh mục",
      value: stats.categoriesCount,
      icon: FolderTree,
      href: "/admin/categories",
      color: "bg-emerald-500",
    },
    {
      title: "Thuộc tính EAV",
      value: stats.attributesCount,
      icon: Sliders,
      href: "/admin/attributes",
      color: "bg-amber-500",
    },
    {
      title: "Tệp tin Media",
      value: stats.mediaCount,
      icon: ImageIcon,
      href: "/admin/media",
      color: "bg-purple-500",
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Tổng quan Cửa Hàng</h1>
          <p className="text-sm text-slate-500 mt-1">
            Theo dõi trạng thái sản phẩm, danh mục và cấu hình cửa hàng.
          </p>
        </div>
        <Link
          href="/admin/products/new"
          className="inline-flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors"
        >
          <Package className="h-4 w-4" />
          Thêm sản phẩm mới
        </Link>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 text-indigo-600 animate-spin" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {statCards.map((card) => (
              <Link
                key={card.title}
                href={card.href}
                className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow group flex flex-col justify-between"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase text-slate-500 tracking-wider">
                    {card.title}
                  </span>
                  <div className={`p-2 rounded-lg text-white ${card.color}`}>
                    <card.icon className="h-5 w-5" />
                  </div>
                </div>
                <div className="mt-4 flex items-baseline justify-between">
                  <span className="text-3xl font-extrabold text-slate-900">
                    {card.value}
                  </span>
                  <span className="text-xs font-medium text-indigo-600 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform flex items-center">
                    Xem chi tiết <ArrowUpRight className="h-3.5 w-3.5 ml-0.5" />
                  </span>
                </div>
              </Link>
            ))}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <TrendingUp className="h-5 w-5 text-indigo-600" />
              <h2 className="text-base font-semibold text-slate-900">
                Lối tắt thao tác nhanh
              </h2>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Link
                href="/admin/categories"
                className="p-4 rounded-lg border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 transition-colors"
              >
                <h3 className="text-sm font-semibold text-slate-800">
                  1. Cấu trúc Danh mục
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Thiết lập cây danh mục đa cấp cho ngành hàng.
                </p>
              </Link>
              <Link
                href="/admin/attributes"
                className="p-4 rounded-lg border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 transition-colors"
              >
                <h3 className="text-sm font-semibold text-slate-800">
                  2. Thuộc tính & Biến thể
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Khai báo Kích cỡ, Màu sắc, RAM cho sản phẩm biến thể.
                </p>
              </Link>
              <Link
                href="/admin/media"
                className="p-4 rounded-lg border border-slate-200 hover:border-indigo-400 hover:bg-indigo-50/40 transition-colors"
              >
                <h3 className="text-sm font-semibold text-slate-800">
                  3. Tải lên Thư viện Ảnh
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  Quản lý kho hình ảnh chất lượng cao gán vào sản phẩm.
                </p>
              </Link>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
