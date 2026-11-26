"use client";

import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Loader2, Mail, MapPin, Phone, Star } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import api from "@/lib/api";
import { unwrapData, unwrapMeta } from "@/lib/apiEnvelope";
import { queryKeys } from "@/lib/queries";
import { StatusPill } from "@/components/admin/AdminUI";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";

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

interface CustomerDetail {
  id: number;
  name: string;
  email: string | null;
  phone: string;
  gender: string | null;
  loyalty_points: number;
  default_address: Record<string, unknown> | null;
  created_at: string;
  first_order_at: string | null;
  orders_count: number;
  total_spent: number;
  last_order_at: string | null;
}

interface CustomerDetailResponse {
  data: CustomerDetail;
  meta: { orders: CustomerOrder[] };
}

const formatAddress = (address: Record<string, unknown> | null) => {
  if (!address) return "Chưa có địa chỉ";
  const parts = ["address", "ward", "district", "city", "province"]
    .map((key) => address[key])
    .filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "Chưa có địa chỉ";
};

/**
 * Lazy-loaded from the customers list: the Radix dialog and the detail query
 * are only downloaded when a merchant opens a customer.
 */
export default function CustomerDetailDialog({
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

  const customer = unwrapData<CustomerDetail | undefined>(detailQuery.data);
  const orders = unwrapMeta(detailQuery.data).orders as CustomerOrder[] | undefined ?? [];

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
                      <div className="shrink-0 text-right">
                        <p className="font-semibold">{formatMoney(order.grand_total)}</p>
                        <StatusPill status={order.status} />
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
