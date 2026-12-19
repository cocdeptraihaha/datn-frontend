"use client";

import { Package, RefreshCw } from "lucide-react";
import InventoryAdjustDialog from "@/features/admin/inventory/InventoryAdjustDialog";
import InventoryLevelsPanel from "@/features/admin/inventory/InventoryLevelsPanel";
import useInventoryAdjustment from "@/features/admin/inventory/useInventoryAdjustment";
import useInventoryLevels from "@/features/admin/inventory/useInventoryLevels";

export default function AdminInventoryPage() {
  const {
    selectedLocation,
    setSelectedLocation,
    search,
    setSearch,
    levels,
    locations,
    loading,
    isPending,
    refetch,
    handleSearchSubmit,
  } = useInventoryLevels();
  const adjustment = useInventoryAdjustment();

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-[26px] font-semibold tracking-tight text-[var(--app-card-foreground)] flex items-center gap-2.5">
            <Package className="h-7 w-7 text-[var(--app-accent-foreground)]" />
            Tồn Kho Đa Điểm
          </h1>
          <p className="text-sm text-[var(--app-muted-foreground)] mt-1">
            Quản lý số lượng tồn kho theo từng địa điểm, điều chỉnh nhanh
            chóng.
          </p>
        </div>

        <button
          onClick={() => void refetch()}
          className="flex items-center gap-2 px-4 py-2 bg-[var(--app-card)] border border-[var(--app-border)] hover:bg-[var(--app-muted)] rounded-xl text-sm font-semibold text-[var(--app-card-foreground)] transition-colors shadow-sm self-start sm:self-auto"
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? "animate-spin text-[var(--app-accent-foreground)]" : ""}`}
          />
          Làm mới
        </button>
      </div>

      <InventoryLevelsPanel
        selectedLocation={selectedLocation}
        onLocationChange={setSelectedLocation}
        search={search}
        onSearchChange={setSearch}
        onSearchSubmit={handleSearchSubmit}
        locations={locations}
        levels={levels}
        loading={loading}
        isPending={isPending}
        isAdjusting={adjustment.isAdjusting}
        onAdjust={adjustment.openAdjust}
      />

      {adjustment.adjustModal && (
        <InventoryAdjustDialog
          level={adjustment.adjustModal}
          register={adjustment.register}
          errors={adjustment.errors}
          adjustType={adjustment.adjustType}
          setValue={adjustment.setValue}
          onSubmit={adjustment.onSubmitAdjust}
          onClose={adjustment.closeAdjust}
          isAdjusting={adjustment.isAdjusting}
        />
      )}
    </div>
  );
}
