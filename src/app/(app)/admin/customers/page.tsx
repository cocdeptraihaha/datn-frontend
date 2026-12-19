"use client";

import dynamic from "next/dynamic";
import { PageHeader } from "@/components/admin/AdminUI";
import CustomersTable from "@/features/admin/customers/CustomersTable";
import CustomersSearchBar from "@/features/admin/customers/CustomersSearchBar";
import CustomersSummaryCards from "@/features/admin/customers/CustomersSummaryCards";
import useCustomersList from "@/features/admin/customers/useCustomersList";

const CustomerDetailDialog = dynamic(
  () => import("@/components/admin/CustomerDetailDialog"),
  { ssr: false },
);

export default function CustomersPage() {
  const customers = useCustomersList();

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Bán hàng"
        title="Khách hàng"
        description="Theo dõi khách đã mua, số đơn, tổng chi tiêu và lịch sử mua hàng."
      />

      <CustomersSummaryCards
        summary={customers.summary}
        customers={customers.customers}
      />

      <CustomersSearchBar
        searchInput={customers.searchInput}
        onSearchInputChange={customers.setSearchInput}
        search={customers.search}
        onSubmit={customers.handleSearch}
        onClear={customers.clearFilters}
      />

      <CustomersTable
        customers={customers.customers}
        loading={customers.loading}
        isFetching={customers.isFetching}
        pageInfo={customers.pageInfo}
        onPageChange={customers.setPage}
        onSelectCustomer={customers.setSelectedCustomerId}
      />

      <CustomerDetailDialog
        customerId={customers.selectedCustomerId}
        onClose={() => customers.setSelectedCustomerId(null)}
      />
    </div>
  );
}
