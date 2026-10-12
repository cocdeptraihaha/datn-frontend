"use client";

import { useEffect, useState, useCallback } from "react";
import {
  ShoppingBag,
  Search,
  RefreshCw,
  Eye,
  CheckCircle2,
  Clock,
  XCircle,
  X,
  MapPin,
  Phone,
  User,
} from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";

interface OrderItem {
  id: number;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  customer_email?: string;
  status: string;
  financial_status: string;
  fulfillment_status: string;
  payment_method: string;
  grand_total: number;
  subtotal: number;
  shipping_total: number;
  created_at: string;
  shipping_address: {
    address: string;
    city?: string;
    district?: string;
    ward?: string;
  };
  notes?: string;
  items?: Array<{
    id: number;
    product_name: string;
    variant_title?: string;
    sku?: string;
    price: number;
    quantity: number;
    total: number;
    options_snapshot?: Record<string, string>;
  }>;
}

export default function AdminOrdersPage() {
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [statusCounts, setStatusCounts] = useState({
    all: 0,
    open: 0,
    confirmed: 0,
    completed: 0,
    cancelled: 0,
  });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState("all");
  const [search, setSearch] = useState("");

  // Modal Detail & Update Status State
  const [selectedOrder, setSelectedOrder] = useState<OrderItem | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);

  const fetchOrders = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (activeTab !== "all") params.status = activeTab;
      if (search) params.search = search;

      const res = await api.get("/admin/orders", { params });
      setOrders(res.data.orders?.data || res.data.orders || []);
      if (res.data.status_counts) {
        setStatusCounts(res.data.status_counts);
      }
    } catch (error: unknown) {
      toast.error((error as { response?: { data?: { message?: string } } }).response?.data?.message || "Không thể tải danh sách đơn hàng");
    } finally {
      setLoading(false);
    }
  }, [activeTab, search]);

  useEffect(() => {
    const load = async () => {
      await fetchOrders();
    };
    load();
  }, [fetchOrders]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchOrders();
  };

  const handleUpdateStatus = async (
    orderId: number,
    updates: {
      status?: string;
      financial_status?: string;
      fulfillment_status?: string;
    }
  ) => {
    setIsUpdating(true);
    try {
      const res = await api.put(`/admin/orders/${orderId}/status`, updates);
      toast.success(res.data.message || "Cập nhật đơn hàng thành công!");

      // Update in list
      setOrders((prev) =>
        prev.map((o) => (o.id === orderId ? { ...o, ...updates } : o))
      );

      // Update in modal
      if (selectedOrder && selectedOrder.id === orderId) {
        setSelectedOrder((prev) => (prev ? { ...prev, ...updates } : null));
      }
    } catch (error: unknown) {
      toast.error((error as { response?: { data?: { message?: string } } }).response?.data?.message || "Cập nhật trạng thái thất bại");
    } finally {
      setIsUpdating(false);
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "open":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200">
            <Clock className="h-3 w-3" /> Mới tạo
          </span>
        );
      case "confirmed":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <CheckCircle2 className="h-3 w-3" /> Đã xác nhận
          </span>
        );
      case "completed":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <CheckCircle2 className="h-3 w-3" /> Hoàn thành
          </span>
        );
      case "cancelled":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200">
            <XCircle className="h-3 w-3" /> Đã hủy
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
            {status}
          </span>
        );
    }
  };

  const tabs = [
    { id: "all", name: "Tất cả", count: statusCounts.all },
    { id: "open", name: "Chờ duyệt", count: statusCounts.open },
    { id: "confirmed", name: "Đã duyệt", count: statusCounts.confirmed },
    { id: "completed", name: "Hoàn thành", count: statusCounts.completed },
    { id: "cancelled", name: "Đã hủy", count: statusCounts.cancelled },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
            <ShoppingBag className="h-7 w-7 text-indigo-600" />
            Quản Lý Đơn Hàng (Orders)
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Theo dõi, xử lý và cập nhật tiến trình giao hàng và thanh toán cho khách hàng.
          </p>
        </div>

        <button
          onClick={fetchOrders}
          className="flex items-center gap-2 px-4 py-2 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl text-sm font-semibold text-slate-700 transition-colors shadow-sm self-start sm:self-auto"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin text-indigo-600" : ""}`} />
          Làm mới
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200 gap-2 overflow-x-auto">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`pb-3 px-3 text-sm font-semibold whitespace-nowrap border-b-2 transition-colors flex items-center gap-2 ${
              activeTab === tab.id
                ? "border-indigo-600 text-indigo-600"
                : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            <span>{tab.name}</span>
            <span
              className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                activeTab === tab.id
                  ? "bg-indigo-50 text-indigo-600"
                  : "bg-slate-100 text-slate-500"
              }`}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Search Toolbar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between">
        <form onSubmit={handleSearchSubmit} className="w-full md:w-96 relative">
          <Search className="h-4 w-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm theo mã đơn, người nhận, SĐT..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
          />
        </form>
      </div>

      {/* Orders Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center gap-3">
            <RefreshCw className="h-8 w-8 animate-spin text-indigo-600" />
            <p className="text-sm font-medium text-slate-500">Đang nạp danh sách đơn hàng...</p>
          </div>
        ) : orders.length === 0 ? (
          <div className="py-16 text-center text-slate-500 space-y-2">
            <ShoppingBag className="h-10 w-10 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-700">Chưa có đơn hàng nào</p>
            <p className="text-xs text-slate-400">Đơn hàng mới tạo từ Storefront sẽ xuất hiện tại đây.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 border-b border-slate-100 text-slate-500 text-xs font-bold uppercase tracking-wider">
                <tr>
                  <th className="py-3.5 px-6">Mã đơn</th>
                  <th className="py-3.5 px-6">Thời gian</th>
                  <th className="py-3.5 px-6">Khách hàng</th>
                  <th className="py-3.5 px-6">Thanh toán</th>
                  <th className="py-3.5 px-6">Trạng thái</th>
                  <th className="py-3.5 px-6">Tổng tiền</th>
                  <th className="py-3.5 px-6 text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-4 px-6 font-bold text-slate-900">{o.order_number}</td>
                    <td className="py-4 px-6 text-xs text-slate-500">
                      {new Date(o.created_at).toLocaleString("vi-VN")}
                    </td>
                    <td className="py-4 px-6">
                      <div className="font-semibold text-slate-800 text-xs">{o.customer_name}</div>
                      <div className="text-slate-500 text-xs">{o.customer_phone}</div>
                    </td>
                    <td className="py-4 px-6">
                      <span className="text-xs font-semibold uppercase px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {o.payment_method}
                      </span>
                      <div className="text-[11px] text-slate-400 mt-0.5 capitalize">
                        {o.financial_status === "paid" ? "Đã trả tiền" : "Chờ thanh toán"}
                      </div>
                    </td>
                    <td className="py-4 px-6">{getStatusBadge(o.status)}</td>
                    <td className="py-4 px-6 font-bold text-slate-900">
                      {Number(o.grand_total).toLocaleString("vi-VN")} đ
                    </td>
                    <td className="py-4 px-6 text-right">
                      <button
                        onClick={() => setSelectedOrder(o)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-indigo-50 hover:text-indigo-600 text-slate-700 text-xs font-semibold rounded-lg transition-colors"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Xem & Xử lý
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Order Detail */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-slate-100 relative animate-in fade-in zoom-in-95 duration-150 space-y-6">
            <button
              onClick={() => setSelectedOrder(null)}
              className="absolute right-4 top-4 p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>

            <div>
              <div className="flex items-center gap-3">
                <h3 className="text-xl font-bold text-slate-900">
                  Chi Tiết Đơn: {selectedOrder.order_number}
                </h3>
                {getStatusBadge(selectedOrder.status)}
              </div>
              <p className="text-xs text-slate-400 mt-1">
                Đặt lúc: {new Date(selectedOrder.created_at).toLocaleString("vi-VN")}
              </p>
            </div>

            {/* Customer & Shipping Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs">
              <div className="space-y-1.5">
                <div className="font-bold uppercase text-slate-400 tracking-wider flex items-center gap-1.5 mb-1">
                  <User className="h-3.5 w-3.5 text-indigo-600" /> Người Nhận Hàng
                </div>
                <div className="font-semibold text-slate-800 text-sm">{selectedOrder.customer_name}</div>
                <div className="text-slate-600 flex items-center gap-1">
                  <Phone className="h-3 w-3 text-slate-400" /> {selectedOrder.customer_phone}
                </div>
                {selectedOrder.customer_email && (
                  <div className="text-slate-500">{selectedOrder.customer_email}</div>
                )}
              </div>

              <div className="space-y-1.5">
                <div className="font-bold uppercase text-slate-400 tracking-wider flex items-center gap-1.5 mb-1">
                  <MapPin className="h-3.5 w-3.5 text-rose-600" /> Địa Chỉ Giao Hàng
                </div>
                <div className="text-slate-700 leading-relaxed font-medium">
                  {selectedOrder.shipping_address?.address}
                  {selectedOrder.shipping_address?.district && `, ${selectedOrder.shipping_address.district}`}
                  {selectedOrder.shipping_address?.city && `, ${selectedOrder.shipping_address.city}`}
                </div>
                {selectedOrder.notes && (
                  <div className="pt-1 text-slate-500 italic">
                    Ghi chú: &quot;{selectedOrder.notes}&quot;
                  </div>
                )}
              </div>
            </div>

            {/* Items Purchased */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">
                Sản Phẩm Đã Mua ({selectedOrder.items?.length ?? 0} dòng)
              </h4>
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {selectedOrder.items?.map((item) => (
                  <div key={item.id} className="p-3.5 flex items-center justify-between text-sm">
                    <div>
                      <div className="font-bold text-slate-900">{item.product_name}</div>
                      <div className="text-xs text-slate-500 mt-0.5">
                        SKU: <span className="font-mono">{item.sku}</span> • SL:{" "}
                        <strong className="text-slate-800">{item.quantity}</strong>
                      </div>
                    </div>
                    <div className="font-bold text-slate-900">
                      {Number(item.total).toLocaleString("vi-VN")} đ
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-3 flex justify-between items-center text-sm">
                <span className="font-semibold text-slate-500">Tổng thanh toán:</span>
                <span className="text-xl font-black text-indigo-600">
                  {Number(selectedOrder.grand_total).toLocaleString("vi-VN")} đ
                </span>
              </div>
            </div>

            {/* Action Bar for Statuses */}
            <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                Cập Nhật Tiến Trình Đơn Hàng
              </h4>
              <div className="flex flex-wrap gap-2">
                {selectedOrder.status === "open" && (
                  <button
                    disabled={isUpdating}
                    onClick={() =>
                      handleUpdateStatus(selectedOrder.id, { status: "confirmed" })
                    }
                    className="px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
                  >
                    Duyệt Đơn Hàng (Xác nhận)
                  </button>
                )}

                {selectedOrder.status === "confirmed" && (
                  <button
                    disabled={isUpdating}
                    onClick={() =>
                      handleUpdateStatus(selectedOrder.id, {
                        status: "completed",
                        fulfillment_status: "delivered",
                        financial_status: "paid",
                      })
                    }
                    className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold shadow-sm transition-colors"
                  >
                    Hoàn Thành Đơn & Thu Tiền
                  </button>
                )}

                {selectedOrder.financial_status === "pending" && (
                  <button
                    disabled={isUpdating}
                    onClick={() =>
                      handleUpdateStatus(selectedOrder.id, { financial_status: "paid" })
                    }
                    className="px-3.5 py-2 bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 rounded-lg text-xs font-semibold transition-colors"
                  >
                    Đánh dấu Đã Thanh Toán
                  </button>
                )}

                {selectedOrder.status !== "cancelled" && (
                  <button
                    disabled={isUpdating}
                    onClick={() => {
                      if (window.confirm("Hủy đơn hàng này và tự động hoàn trả tồn kho?")) {
                        handleUpdateStatus(selectedOrder.id, { status: "cancelled" });
                      }
                    }}
                    className="px-3.5 py-2 bg-rose-50 text-rose-600 hover:bg-rose-100 border border-rose-200 rounded-lg text-xs font-semibold transition-colors"
                  >
                    Hủy Đơn (Hoàn Tồn Kho)
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
