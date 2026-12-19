"use client";

import { Loader2 } from "lucide-react";
import { useCustomerOrderDetailQuery } from "@/features/customer-orders/queries";
import type { CustomerHistoryOrder } from "@/features/customer-orders/queries";
import {
  FINANCIAL_STATUS,
  FULFILLMENT_STATUS,
  ORDER_STATUS,
  statusMeta,
} from "@/lib/orderStatus";

const formatMoney = (value: number | string) =>
  Number(value).toLocaleString("vi-VN", { style: "currency", currency: "VND" });

function OrderStatuses({ order }: { order: CustomerHistoryOrder }) {
  const rows: Array<{ label: string; value: string }> = [
    {
      label: "Đơn hàng",
      value: order.status
        ? statusMeta(ORDER_STATUS, order.status).label
        : "Chưa có thông tin",
    },
    {
      label: "Giao hàng",
      value: order.fulfillment_status
        ? statusMeta(FULFILLMENT_STATUS, order.fulfillment_status).label
        : "Chưa có thông tin",
    },
    {
      label: "Thanh toán",
      value: order.financial_status
        ? statusMeta(FINANCIAL_STATUS, order.financial_status).label
        : "Chưa có thông tin",
    },
  ];

  return (
    <dl className="mt-3 grid w-full basis-full grid-cols-1 gap-2 text-left text-sm sm:grid-cols-3">
      {rows.map((row) => (
        <div
          key={row.label}
          className="rounded-md border border-tenant-foreground/10 bg-tenant-background px-3 py-2"
        >
          <dt className="text-tenant-foreground/80">{row.label}</dt>
          <dd className="mt-0.5 font-semibold text-tenant-foreground">{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

function OrderDetail({ orderNumber }: { orderNumber: string }) {
  const detailQuery = useCustomerOrderDetailQuery(orderNumber);

  if (detailQuery.isLoading) {
    return (
      <div className="mt-3 flex items-center gap-2 border-t border-tenant-foreground/10 pt-3 text-sm text-tenant-foreground/70">
        <Loader2 className="h-4 w-4 animate-spin text-tenant-foreground" />
        Đang tải chi tiết đơn hàng
      </div>
    );
  }

  if (detailQuery.isError || !detailQuery.data) {
    return (
      <div className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
        <p>Không thể tải chi tiết đơn hàng</p>
        <button
          type="button"
          onClick={() => detailQuery.refetch()}
          className="mt-2 rounded-md border border-red-200 bg-red-50 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-100"
        >
          Thử lại
        </button>
      </div>
    );
  }

  const order = detailQuery.data;

  return (
    <div className="mt-3 space-y-2 border-t border-tenant-foreground/10 pt-3">
      {order.items && order.items.length > 0 ? (
        <ul className="space-y-1">
          {order.items.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 text-sm">
              <span className="text-tenant-foreground">
                {item.product_name} × {item.quantity}
              </span>
              <span className="text-tenant-foreground/80">
                {item.total !== undefined && item.total !== null ? formatMoney(item.total) : "—"}
              </span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-tenant-foreground/70">Đơn hàng chưa có chi tiết sản phẩm.</p>
      )}
      <div className="flex items-center justify-between border-t border-tenant-foreground/10 pt-2 text-sm font-semibold text-tenant-foreground">
        <span>Tổng cộng</span>
        <span>{formatMoney(order.grand_total)}</span>
      </div>
    </div>
  );
}

export default function AccountOrderDetail({ order }: { order: CustomerHistoryOrder }) {
  return (
    <>
      <OrderStatuses order={order} />
      <OrderDetail orderNumber={order.order_number} />
    </>
  );
}
