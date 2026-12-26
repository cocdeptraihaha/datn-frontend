"use client";

import { Suspense, useState, type KeyboardEvent } from "react";
import { History, Package, RefreshCw } from "lucide-react";
import InventoryAdjustDialog from "@/features/admin/inventory/InventoryAdjustDialog";
import InventoryLevelsPanel from "@/features/admin/inventory/InventoryLevelsPanel";
import InventoryHistoryPanel from "@/features/admin/inventory/InventoryHistoryPanel";
import useInventoryAdjustment from "@/features/admin/inventory/useInventoryAdjustment";
import useInventoryLevels from "@/features/admin/inventory/useInventoryLevels";

export default function AdminInventoryPage() {
  return <Suspense fallback={<p role="status">Đang tải kho hàng...</p>}><InventoryContent /></Suspense>;
}
function InventoryContent() {
  const [tab, setTab] = useState<"levels" | "movements">("levels");
  const tabs = [
    { id: "levels", label: "Tồn kho hiện tại", icon: Package },
    { id: "movements", label: "Lịch sử tồn kho", icon: History },
  ] as const;

  function navigateTabs(event: KeyboardEvent<HTMLButtonElement>) {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? "levels" : event.key === "End" ? "movements" : tab === "levels" ? "movements" : "levels";
    setTab(next);
    document.getElementById("inventory-tab-" + next)?.focus();
  }
  const {
    selectedLocation,
    setSelectedLocation,
    lowStock,
    setLowStock,
    pageInfo,
    setPage,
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

        {tab === "levels" && <button
          onClick={() => void refetch()}
          className="flex items-center gap-2 px-4 py-2 bg-[var(--app-card)] border border-[var(--app-border)] hover:bg-[var(--app-muted)] rounded-xl text-sm font-semibold text-[var(--app-card-foreground)] transition-colors shadow-sm self-start sm:self-auto"
        >
          <RefreshCw
            className={`h-4 w-4 ${loading ? "animate-spin text-[var(--app-accent-foreground)]" : ""}`}
          />
          Làm mới
        </button>}
      </div>

      <div role="tablist" aria-label="Chức năng kho hàng" className="flex flex-wrap gap-2 border-b border-[var(--app-border)]">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            id={"inventory-tab-" + id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls={"inventory-panel-" + id}
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
            onKeyDown={navigateTabs}
            className={"inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] " + (tab === id ? "border-[var(--app-primary)] text-[var(--app-primary)]" : "border-transparent text-[var(--app-muted-foreground)] hover:text-[var(--app-card-foreground)]")}
          >
            <Icon className="h-4 w-4" aria-hidden="true" /> {label}
          </button>
        ))}
      </div>

      <div id="inventory-panel-levels" role="tabpanel" aria-labelledby="inventory-tab-levels" hidden={tab !== "levels"}>
        {tab === "levels" && (
          <InventoryLevelsPanel
            lowStock={lowStock}
            onLowStockChange={setLowStock}
            pageInfo={pageInfo}
            onPageChange={setPage}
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
        )}
      </div>
      <div id="inventory-panel-movements" role="tabpanel" aria-labelledby="inventory-tab-movements" hidden={tab !== "movements"}>
        {tab === "movements" && <InventoryHistoryPanel />}
      </div>

      {adjustment.adjustModal && tab === "levels" && (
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
