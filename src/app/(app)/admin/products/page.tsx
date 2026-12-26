"use client";

import Link from "next/link";
import { Plus } from "lucide-react";
import ProductListTable from "@/features/admin/products/ProductListTable";
import useProductList from "@/features/admin/products/useProductList";
import { useMerchantEntitlements } from "@/features/admin/subscription/useMerchantEntitlements";
import { QuotaNotice } from "@/features/admin/subscription/MerchantEntitlementSummary";

export default function AdminProductsPage() {
  const list = useProductList();
  const entitlements = useMerchantEntitlements();
  const quota = entitlements.gate("products", "products.create");

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[var(--app-card-foreground)]">
            Sản phẩm & Biến thể
          </h1>
          <p className="text-sm text-[var(--app-muted-foreground)] mt-1">
            Quản lý danh mục hàng hóa, giá bán, SKU và lượng hàng trong kho.
          </p>
        </div>
        {quota.blocked ? (
          <button type="button" disabled title={quota.reason ?? undefined} className="inline-flex items-center gap-2 rounded-lg border border-[var(--app-border)] px-4 py-2 text-sm font-semibold text-[var(--app-muted-foreground)] opacity-70">
            <Plus className="h-4 w-4" /> Thêm sản phẩm
          </button>
        ) : (
          <Link
            href="/admin/products/new"
            className="inline-flex items-center gap-2 px-4 py-2 bg-[var(--app-primary)] hover:bg-[var(--app-primary-hover)] text-[var(--app-primary-foreground)] text-sm font-semibold rounded-lg shadow-sm transition-colors"
          >
            <Plus className="h-4 w-4" />
            Thêm sản phẩm
          </Link>
        )}
      </div>

      <QuotaNotice read={entitlements} resource="products" gate={quota} />

      <ProductListTable
        search={list.search}
        onSearchChange={list.handleSearchChange}
        categoryFilter={list.categoryFilter}
        onCategoryChange={list.handleCategoryChange}
        categories={list.categories}
        products={list.products}
        loading={list.loading}
        isPending={list.isPending}
        isFetching={list.isFetching}
        pageInfo={list.pageInfo}
        onPageChange={list.setPage}
        onDelete={list.handleDelete}
      />
    </div>
  );
}
