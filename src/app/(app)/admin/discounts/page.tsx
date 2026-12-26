"use client";

import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";
import DiscountCreateDialog from "@/features/admin/discounts/DiscountCreateDialog";
import DiscountsTable from "@/features/admin/discounts/DiscountsTable";
import useDiscounts from "@/features/admin/discounts/useDiscounts";

export default function DiscountsPage() {
  const discounts = useDiscounts();

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight">
            Mã Giảm Giá
          </h1>
          <p className="text-muted-foreground mt-1">
            Quản lý các chương trình khuyến mãi và mã giảm giá cho khách hàng
          </p>
        </div>

        <DiscountCreateDialog
          open={discounts.isCreateModalOpen}
          onOpenChange={discounts.setIsCreateModalOpen}
          saving={discounts.saving}
          register={discounts.register}
          control={discounts.control}
          errors={discounts.errors}
          onDateInvalidChange={discounts.onDateInvalidChange}
          onSubmit={discounts.onSubmit}
          onCancel={() => discounts.setIsCreateModalOpen(false)}
        />
      </div>

      <div className="flex items-center space-x-2 bg-background p-1 rounded-md">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Tìm kiếm mã code..."
            className="pl-8"
            value={discounts.searchQuery}
            onChange={(e) => discounts.setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      <DiscountsTable
        loading={discounts.loading}
        totalDiscountCount={discounts.discounts.length}
        discounts={discounts.filteredDiscounts}
        isPending={discounts.isPending}
        onDelete={discounts.handleDelete}
        onVisibility={discounts.setCheckoutVisibility}
      />
    </div>
  );
}
