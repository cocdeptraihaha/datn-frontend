"use client";

import { Loader2, ShoppingBag, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AdminCard, EmptyState } from "@/components/admin/AdminUI";
import { TablePagination } from "@/components/admin/TablePagination";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";
import type { AdminPageInfo } from "@/lib/query-results";
import type { Customer } from "./types";

export default function CustomersTable({
  customers,
  loading,
  isFetching,
  pageInfo,
  onPageChange,
  onSelectCustomer,
}: {
  customers: Customer[];
  loading: boolean;
  isFetching: boolean;
  pageInfo: AdminPageInfo | null;
  onPageChange: (page: number) => void;
  onSelectCustomer: (id: number) => void;
}) {
  return (
    <AdminCard className="overflow-hidden">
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
                <td colSpan={6}>
                  <EmptyState
                    icon={Users}
                    title="Không có dữ liệu"
                    description="Khách hàng sẽ xuất hiện ở đây sau khi cửa hàng có đơn hàng."
                  />
                </td>
              </tr>
            ) : (
              customers.map((customer) => (
                <tr
                  key={customer.id}
                  className="transition-colors hover:bg-[var(--app-muted)]"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--app-accent)] font-medium text-[var(--app-accent-foreground)]">
                        {customer.name.charAt(0)}
                      </div>
                      <div>
                        <p className="font-medium text-foreground">
                          {customer.name}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Tham gia: {formatDate(customer.created_at)}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <p>{customer.phone}</p>
                    <p className="text-xs text-muted-foreground">
                      {customer.email || "—"}
                    </p>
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
                    {customer.last_order_at
                      ? formatDateTime(customer.last_order_at)
                      : "Chưa mua"}
                  </td>
                  <td className="px-6 py-4 text-center">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onSelectCustomer(customer.id)}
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

      {pageInfo && (
        <TablePagination
          page={pageInfo.page}
          lastPage={pageInfo.lastPage}
          total={pageInfo.total}
          perPage={pageInfo.perPage}
          itemLabel="khách hàng"
          busy={isFetching}
          onPageChange={onPageChange}
        />
      )}
    </AdminCard>
  );
}
