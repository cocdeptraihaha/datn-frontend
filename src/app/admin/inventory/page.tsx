"use client";

import { useEffect, useState, useCallback } from "react";
import {
  Package,
  Search,
  RefreshCw,
  MapPin,
  X,
  PlusSquare,
  MinusSquare,
} from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";

interface InventoryLevel {
  id: number;
  product_name: string;
  sku: string;
  location_name: string;
  location_id: number;
  on_hand: number;
  committed: number;
  available: number;
  incoming: number;
}

interface Location {
  id: number;
  name: string;
}

export default function AdminInventoryPage() {
  const [levels, setLevels] = useState<InventoryLevel[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedLocation, setSelectedLocation] = useState<string>("all");
  const [search, setSearch] = useState("");

  const [adjustModal, setAdjustModal] = useState<InventoryLevel | null>(null);
  const [adjustQty, setAdjustQty] = useState<number | "">("");
  const [adjustType, setAdjustType] = useState<"add" | "subtract">("add");
  const [isAdjusting, setIsAdjusting] = useState(false);

  const fetchInventory = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (selectedLocation !== "all") params.location_id = selectedLocation;
      if (search) params.search = search;

      const res = await api.get("/admin/inventory/levels", { params });
      setLevels(res.data.data || res.data || []);
      if (res.data.locations) {
        setLocations(res.data.locations);
      }
    } catch (error: unknown) {
      toast.error((error as { response?: { data?: { message?: string } } }).response?.data?.message || "Lỗi tải dữ liệu tồn kho");
    } finally {
      setLoading(false);
    }
  }, [selectedLocation, search]);

  useEffect(() => {
    const load = async () => {
      await fetchInventory();
    };
    load();
  }, [fetchInventory]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchInventory();
  };

  const handleAdjustSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustModal || adjustQty === "" || Number(adjustQty) <= 0) {
      toast.error("Vui lòng nhập số lượng hợp lệ");
      return;
    }

    setIsAdjusting(true);
    try {
      const quantity = adjustType === "add" ? Number(adjustQty) : -Number(adjustQty);
      await api.post("/admin/inventory/adjust", {
        inventory_level_id: adjustModal.id,
        quantity,
      });
      toast.success("Điều chỉnh tồn kho thành công!");
      setAdjustModal(null);
      setAdjustQty("");
      fetchInventory();
    } catch (error: unknown) {
      toast.error((error as { response?: { data?: { message?: string } } }).response?.data?.message || "Điều chỉnh tồn kho thất bại");
    } finally {
      setIsAdjusting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 dark:text-white tracking-tight flex items-center gap-2.5">
            <Package className="h-7 w-7 text-indigo-600 dark:text-indigo-400" />
            Tồn Kho Đa Điểm
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Quản lý số lượng tồn kho theo từng địa điểm, điều chỉnh nhanh chóng.
          </p>
        </div>

        <button
          onClick={fetchInventory}
          className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700 rounded-xl text-sm font-semibold text-slate-700 dark:text-slate-200 transition-colors shadow-sm self-start sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin text-indigo-600 dark:text-indigo-400" : ""}`} />
          Làm mới
        </button>
      </div>

      {/* Toolbar */}
      <div className="bg-white dark:bg-slate-800 p-4 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm flex flex-col md:flex-row items-center gap-4">
        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto pb-2 md:pb-0">
          <MapPin className="h-4 w-4 text-slate-400 hidden md:block" />
          <select
            value={selectedLocation}
            onChange={(e) => setSelectedLocation(e.target.value)}
            className="w-full md:w-48 pl-3 pr-8 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          >
            <option value="all">Tất cả chi nhánh (Locations)</option>
            {locations.map((loc) => (
              <option key={loc.id} value={loc.id}>
                {loc.name}
              </option>
            ))}
          </select>
        </div>

        <form onSubmit={handleSearchSubmit} className="w-full md:w-96 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm theo mã SKU, tên sản phẩm..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />
        </form>
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-slate-800 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <RefreshCw className="h-8 w-8 animate-spin text-indigo-600 dark:text-indigo-400" />
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Đang nạp dữ liệu tồn kho...</p>
          </div>
        ) : levels.length === 0 ? (
          <div className="py-16 text-center text-slate-500 dark:text-slate-400 space-y-2">
            <Package className="h-10 w-10 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">Không tìm thấy dữ liệu</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm whitespace-nowrap">
              <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-6">Sản phẩm / SKU</th>
                  <th className="py-3.5 px-6">Chi nhánh (Location)</th>
                  <th className="py-3.5 px-6 text-right">Available</th>
                  <th className="py-3.5 px-6 text-right">On Hand</th>
                  <th className="py-3.5 px-6 text-right">Committed</th>
                  <th className="py-3.5 px-6 text-right">Incoming</th>
                  <th className="py-3.5 px-6 text-center">Thao tác</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {levels.map((lvl) => (
                  <tr key={lvl.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-700/50 transition-colors">
                    <td className="py-4 px-6">
                      <div className="font-bold text-slate-900 dark:text-white">{lvl.product_name}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                        {lvl.sku}
                      </div>
                    </td>
                    <td className="py-4 px-6 text-slate-700 dark:text-slate-300 font-medium">
                      {lvl.location_name}
                    </td>
                    <td className="py-4 px-6 text-right">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-bold bg-indigo-50 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-400">
                        {lvl.available}
                      </span>
                    </td>
                    <td className="py-4 px-6 text-right font-semibold text-slate-900 dark:text-slate-200">
                      {lvl.on_hand}
                    </td>
                    <td className="py-4 px-6 text-right text-slate-500 dark:text-slate-400">
                      {lvl.committed}
                    </td>
                    <td className="py-4 px-6 text-right text-slate-500 dark:text-slate-400">
                      {lvl.incoming}
                    </td>
                    <td className="py-4 px-6 text-center">
                      <button
                        onClick={() => {
                          setAdjustModal(lvl);
                          setAdjustQty("");
                          setAdjustType("add");
                        }}
                        className="inline-flex items-center px-3 py-1.5 bg-slate-100 dark:bg-slate-700 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-indigo-900/50 dark:hover:text-indigo-300 text-slate-700 dark:text-slate-300 text-xs font-semibold rounded-lg transition-colors"
                      >
                        Điều chỉnh
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Adjust Modal */}
      {adjustModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white dark:bg-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 dark:border-slate-700 relative animate-in fade-in zoom-in-95 duration-150">
            <button
              onClick={() => setAdjustModal(null)}
              className="absolute right-4 top-4 p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-xl font-bold text-slate-900 dark:text-white mb-2">
              Điều chỉnh tồn kho
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6">
              {adjustModal.product_name} (<span className="font-mono">{adjustModal.sku}</span>) tại{" "}
              <strong>{adjustModal.location_name}</strong>
            </p>

            <form onSubmit={handleAdjustSubmit} className="space-y-4">
              <div className="flex gap-2 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg">
                <button
                  type="button"
                  onClick={() => setAdjustType("add")}
                  className={`flex-1 py-2 text-sm font-semibold rounded-md flex items-center justify-center gap-2 transition-colors ${
                    adjustType === "add"
                      ? "bg-white dark:bg-slate-700 text-emerald-600 dark:text-emerald-400 shadow-sm"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
                  }`}
                >
                  <PlusSquare className="h-4 w-4" /> Cộng (+)
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustType("subtract")}
                  className={`flex-1 py-2 text-sm font-semibold rounded-md flex items-center justify-center gap-2 transition-colors ${
                    adjustType === "subtract"
                      ? "bg-white dark:bg-slate-700 text-rose-600 dark:text-rose-400 shadow-sm"
                      : "text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300"
                  }`}
                >
                  <MinusSquare className="h-4 w-4" /> Trừ (-)
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
                  Số lượng
                </label>
                <input
                  type="number"
                  min="1"
                  required
                  value={adjustQty}
                  onChange={(e) => setAdjustQty(e.target.value ? Number(e.target.value) : "")}
                  placeholder="Nhập số lượng..."
                  className="w-full px-4 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
                />
              </div>

              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setAdjustModal(null)}
                  className="flex-1 px-4 py-2.5 bg-slate-100 dark:bg-slate-700 hover:bg-slate-200 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 rounded-lg text-sm font-semibold transition-colors"
                >
                  Hủy
                </button>
                <button
                  type="submit"
                  disabled={isAdjusting}
                  className="flex-1 px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-semibold shadow-sm transition-colors flex items-center justify-center disabled:opacity-70"
                >
                  {isAdjusting ? "Đang xử lý..." : "Xác nhận"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
