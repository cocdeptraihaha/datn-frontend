"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Search,
  Star,
  Loader2,
  Users,
  UserCheck,
  ShoppingBag,
  Wallet,
  Phone,
  Mail,
  MapPin,
  CalendarDays,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import api from "@/lib/api";
import { adminRows, queryKeys, useAdminListQuery } from "@/lib/queries";

interface Customer {
  id: number;
  name: string;
  email: string | null;
  phone: string;
  gender: string | null;
  loyalty_points: number;
  default_address: Record<string, unknown> | null;
  created_at: string;
  orders_count: number;
  total_spent: number;
  last_order_at: string | null;
}

interface CustomerOrder {
  id: number;
  order_number: string;
  status: string;
  financial_status: string;
  fulfillment_status: string;
  payment_method: string;
  grand_total: string | number;
  created_at: string;
  items_count?: number;
}

interface CustomerDetail extends Customer {
  first_order_at: string | null;
}

interface CustomerDetailResponse {
  data: CustomerDetail;
  orders: CustomerOrder[];
}

interface CustomerSummary {
  total_customers: number;
  buyers: number;
  total_spent: number;
}

const money = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

const formatMoney = (value: number | string | null | undefined) =>
  money.format(Number(value ?? 0));

const formatDate = (value: string | null | undefined) => {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("vi-VN");
};

const formatDateTime = (value: string | null | undefined) => {
  if (!value) return "—";
  return new Date(value).toLocaleString("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const formatAddress = (address: Record<string, unknown> | null) => {
  if (!address) return "Chưa có địa chỉ";
  const parts = ["address", "ward", "district", "city", "province"]
    .map((key) => address[key])
    .filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "Chưa có địa chỉ";
};

const orderStatusLabels: Record<string, string> = {
  open: "Chờ xử lý",
  confirmed: "Đã xác nhận",
  completed: "Hoàn tất",
  cancelled: "Đã hủy",
};

const orderStatusClasses: Record<string, string> = {
  open: "bg-amber-50 text-amber-700 border-amber-200",
  confirmed: "bg-blue-50 text-blue-700 border-blue-200",
  completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
  cancelled: "bg-rose-50 text-rose-700 border-rose-200",
};

function StatCard({
  label,
  value,
  icon: Icon,
  hint,
}: {
  label: string;
  value: string;
  icon: typeof Users;
  hint?: string;
}) {
  return (
    <div className="bg-card rounded-xl border shadow-sm p-5 flex items-start justify-between">
      <div>
        <p className="text-sm text-muted-foreground">{label}</p>
        <p className="text-2xl font-bold mt-1">{value}</p>
        {hint ? <p className="text-xs text-muted-foreground mt-1">{hint}</p> : null}
      </div>
      <div className="h-10 w-10 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
        <Icon className="h-5 w-5" />
      </div>
    </div>
  );
}

function CustomerDetailDialog({
  customerId,
  onClose,
}: {
  customerId: number | null;
  onClose: () => void;
}) {
  const detailQuery = useQuery({
    queryKey: queryKeys.adminCustomerDetail(customerId ?? "none"),
    queryFn: async () =>
      (await api.get<CustomerDetailResponse>(`/admin/customers/${customerId}`)).data,
    enabled: customerId !== null,
  });

  const customer = detailQuery.data?.data;
  const orders = detailQuery.data?.orders ?? [];

  return (
    <Dialog open={customerId !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[560px] max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Chi tiết khách hàng</DialogTitle>
        </DialogHeader>

        {detailQuery.isLoading || !customer ? (
          <div className="py-12 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mx-auto" />
          </div>
        ) : (
          <div className="space-y-5 py-2">
            <div className="flex items-center gap-4">
              <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xl font-bold">
                {customer.name.charAt(0)}
              </div>
              <div>
                <h3 className="font-semibold text-lg">{customer.name}</h3>
                <p className="text-sm text-muted-foreground">
                  {customer.gender || "Chưa cập nhật giới tính"} · Tham gia{" "}
                  {formatDate(customer.created_at)}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="bg-muted p-3 rounded-lg text-center">
                <p className="text-xs text-muted-foreground mb-1">Đơn hàng</p>
                <p className="font-bold">{customer.orders_count}</p>
              </div>
              <div className="bg-muted p-3 rounded-lg text-center">
                <p className="text-xs text-muted-foreground mb-1">Tổng chi tiêu</p>
                <p className="font-bold text-primary">{formatMoney(customer.total_spent)}</p>
              </div>
              <div className="bg-muted p-3 rounded-lg text-center">
                <p className="text-xs text-muted-foreground mb-1">Điểm tích lũy</p>
                <div className="flex items-center justify-center gap-1 text-amber-500 font-bold">
                  <Star className="h-3.5 w-3.5 fill-current" />
                  {customer.loyalty_points}
                </div>
              </div>
            </div>

            <div className="grid gap-2 border-t pt-4 text-sm">
              <div className="flex items-center gap-2">
                <Phone className="h-4 w-4 text-muted-foreground shrink-0" />
                <span>{customer.phone}</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-muted-foreground shrink-0" />
                <span>{customer.email || "Chưa có email"}</span>
              </div>
              <div className="flex items-start gap-2">
                <MapPin className="h-4 w-4 text-muted-foreground mt-0.5 shrink-0" />
                <span>{formatAddress(customer.default_address)}</span>
              </div>
              <div className="flex items-center gap-2">
                <CalendarDays className="h-4 w-4 text-muted-foreground shrink-0" />
                <span>Đơn gần nhất: {formatDateTime(customer.last_order_at)}</span>
              </div>
            </div>

            <div className="border-t pt-4">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-semibold text-sm">Lịch sử mua hàng</h4>
                <span className="text-xs text-muted-foreground">
                  {orders.length} đơn gần nhất
                </span>
              </div>

              {orders.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4 text-center">
                  Khách hàng chưa có đơn hàng nào.
                </p>
              ) : (
                <ul className="divide-y divide-border rounded-lg border">
                  {orders.map((order) => (
                    <li
                      key={order.id}
                      className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-medium truncate">{order.order_number}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatDateTime(order.created_at)} · {order.payment_method.toUpperCase()}
                        </p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="font-semibold">{formatMoney(order.grand_total)}</p>
                        <span
                          className={`inline-block text-[11px] px-2 py-0.5 rounded-full border ${
                            orderStatusClasses[order.status] ?? "bg-muted text-muted-foreground"
                          }`}
                        >
                          {orderStatusLabels[order.status] ?? order.status}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

export default function CustomersPage() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);

  const customersQuery = useAdminListQuery("customers", {
    per_page: 100,
    ...(search ? { search } : {}),
  });

  const customers = adminRows<Customer>(customersQuery.data);
  const summary = (customersQuery.data as { summary?: CustomerSummary } | undefined)?.summary;
  const loading = customersQuery.isLoading;

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();
    setSearch(searchInput.trim());
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Khách Hàng</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Theo dõi khách đã mua hàng, số đơn, tổng chi tiêu và lịch sử mua.
          </p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Tổng khách hàng"
          value={String(summary?.total_customers ?? 0)}
          icon={Users}
        />
        <StatCard
          label="Khách đã mua"
          value={String(summary?.buyers ?? 0)}
          icon={UserCheck}
          hint="Có ít nhất 1 đơn không bị hủy"
        />
        <StatCard
          label="Tổng doanh thu"
          value={formatMoney(summary?.total_spent ?? 0)}
          icon={Wallet}
        />
      </div>

      <form
        onSubmit={handleSearch}
        className="flex flex-col sm:flex-row gap-3 justify-between bg-card p-4 rounded-xl border shadow-sm"
      >
        <div className="relative w-full max-w-md">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Tìm theo tên, SĐT, email..."
            className="pl-9"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          {(search || searchInput) && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchInput("");
                setSearch("");
              }}
            >
              Xóa lọc
            </Button>
          )}
          <Button type="submit" variant="outline" size="sm">
            Tìm kiếm
          </Button>
        </div>
      </form>

      <div className="bg-card rounded-xl border shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-b">
              <tr>
                <th className="px-6 py-4 font-medium">Khách hàng</th>
                <th className="px-6 py-4 font-medium">Liên hệ</th>
                <th className="px-6 py-4 font-medium text-center">Đơn hàng</th>
                <th className="px-6 py-4 font-medium text-right">Tổng chi tiêu</th>
                <th className="px-6 py-4 font-medium">Đơn gần nhất</th>
                <th className="px-6 py-4 font-medium text-center">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center">
                    <Loader2 className="h-6 w-6 animate-spin text-muted-foreground mx-auto" />
                  </td>
                </tr>
              ) : customers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-muted-foreground">
                    <Users className="h-10 w-10 text-muted-foreground/40 mx-auto mb-3" />
                    <p className="font-medium">Không có dữ liệu</p>
                  </td>
                </tr>
              ) : (
                customers.map((customer) => (
                  <tr key={customer.id} className="hover:bg-muted/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium">
                          {customer.name.charAt(0)}
                        </div>
                        <div>
                          <p className="font-medium text-foreground">{customer.name}</p>
                          <p className="text-xs text-muted-foreground">
                            Tham gia: {formatDate(customer.created_at)}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <p>{customer.phone}</p>
                      <p className="text-xs text-muted-foreground">{customer.email || "—"}</p>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <ShoppingBag className="h-3.5 w-3.5 text-muted-foreground" />
                        {customer.orders_count}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-right font-medium">
                      {formatMoney(customer.total_spent)}
                    </td>
                    <td className="px-6 py-4 text-sm text-muted-foreground">
                      {customer.last_order_at ? formatDateTime(customer.last_order_at) : "Chưa mua"}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedCustomerId(customer.id)}
                      >
                        Chi tiết
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <CustomerDetailDialog
        customerId={selectedCustomerId}
        onClose={() => setSelectedCustomerId(null)}
      />
    </div>
  );
}
