"use client";

import { useState } from "react";
import dynamic from "next/dynamic";
import {
  Search,
  Loader2,
  Users,
  UserCheck,
  ShoppingBag,
  Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { adminPageInfo, adminRows, useAdminListQuery } from "@/lib/queries";
import { unwrapMeta } from "@/lib/apiEnvelope";
import { TablePagination } from "@/components/admin/TablePagination";
import { AdminCard, EmptyState, PageHeader, StatCard } from "@/components/admin/AdminUI";
import { formatDate, formatDateTime, formatMoney } from "@/lib/format";

// The detail dialog (Radix Dialog + extra icons) is only needed when a
// merchant opens a customer, so it ships as its own chunk.
const CustomerDetailDialog = dynamic(
  () => import("@/components/admin/CustomerDetailDialog"),
  { ssr: false },
);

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

interface CustomerSummary {
  total_customers: number;
  buyers: number;
  total_spent: number;
}


export default function CustomersPage() {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedCustomerId, setSelectedCustomerId] = useState<number | null>(null);

  // The API paginates customers; only the current page is fetched and rendered.
  // Page 1 is left out of the params so the key matches the hover prefetch.
  const customersQuery = useAdminListQuery("customers", {
    ...(page > 1 ? { page } : {}),
    ...(search ? { search } : {}),
  });

  const customers = adminRows<Customer>(customersQuery.data);
  const pageInfo = adminPageInfo(customersQuery.data);
  const summary = (unwrapMeta(customersQuery.data).summary as CustomerSummary | undefined);
  const loading = customersQuery.isLoading;

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();
    setSearch(searchInput.trim());
    setPage(1);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Bán hàng"
        title="Khách hàng"
        description="Theo dõi khách đã mua, số đơn, tổng chi tiêu và lịch sử mua hàng."
      />

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          label="Tổng khách hàng"
          value={String(summary?.total_customers ?? 0)}
          icon={Users}
          hint="Toàn bộ hồ sơ khách"
          spark={customers.map((customer) => customer.orders_count)}
          sparkColor="var(--app-info)"
          iconClassName="bg-[var(--app-info-bg)] text-[var(--app-info)]"
        />
        <StatCard
          label="Khách đã mua"
          value={String(summary?.buyers ?? 0)}
          icon={UserCheck}
          hint="Có ít nhất 1 đơn không bị hủy"
          spark={customers.map((customer) => (customer.orders_count > 0 ? 1 : 0))}
        />
        <StatCard
          label="Tổng doanh thu"
          value={formatMoney(summary?.total_spent ?? 0)}
          icon={Wallet}
          hint="Từ đơn chưa bị hủy"
          spark={customers.map((customer) => customer.total_spent)}
          sparkColor="var(--app-info)"
          iconClassName="bg-[var(--app-info-bg)] text-[var(--app-info)]"
        />
      </div>

      <form
        onSubmit={handleSearch}
        className="admin-card flex flex-col justify-between gap-3 p-4 sm:flex-row"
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
                setPage(1);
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

        {pageInfo && (
          <TablePagination
            page={pageInfo.page}
            lastPage={pageInfo.lastPage}
            total={pageInfo.total}
            perPage={pageInfo.perPage}
            itemLabel="khách hàng"
            busy={customersQuery.isFetching}
            onPageChange={setPage}
          />
        )}
      </AdminCard>

      <CustomerDetailDialog
        customerId={selectedCustomerId}
        onClose={() => setSelectedCustomerId(null)}
      />
    </div>
  );
}
