"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { BarChart3, RefreshCw, Search } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/admin/AdminUI";
import { getApiErrorMessage } from "@/components/admin/paymentOperations";
import {
  AFTER_SALES_TABS,
  afterSalesTypeLabel,
  type AfterSalesRowAction,
} from "./after-sales-utils";
import { confirmExchangeDelivered } from "./api";
import AfterSalesReviewDialog from "./AfterSalesReviewDialog";
import AfterSalesInspectDialog from "./AfterSalesInspectDialog";
import AfterSalesRefundDialog from "./AfterSalesRefundDialog";
import AfterSalesReplacementDialog from "./AfterSalesReplacementDialog";
import AfterSalesTable from "./AfterSalesTable";
import { useAfterSalesList } from "./useAfterSalesList";
import type { AfterSalesRequestRow, AfterSalesTabId } from "./types";

type ActionTarget = { action: AfterSalesRowAction; row: AfterSalesRequestRow };

export default function AfterSalesWorkspace({
  tenantId,
  canProcess,
  canRestock,
  isOwner,
  initialSearch = "",
  initialOrderId = "",
}: {
  tenantId: string;
  canProcess: boolean;
  canRestock: boolean;
  isOwner: boolean;
  initialSearch?: string;
  initialOrderId?: string;
}) {
  const list = useAfterSalesList(tenantId, initialSearch, initialOrderId);
  const [target, setTarget] = useState<ActionTarget | null>(null);
  const [busyRowId, setBusyRowId] = useState<string | number | null>(null);
  const { query, rows, pageInfo, statusCounts } = list;

  const countForTab = useMemo(
    () => (tab: (typeof AFTER_SALES_TABS)[number]) => {
      const direct = statusCounts[tab.id];
      if (typeof direct === "number") return direct;
      if (tab.id === "all") return pageInfo?.total ?? rows.length;
      return 0;
    },
    [statusCounts, pageInfo?.total, rows.length],
  );

  const completeReplacement = async (row: AfterSalesRequestRow) => {
    if (busyRowId !== null) return;
    if (
      typeof window !== "undefined" &&
      !window.confirm("Xác nhận đã giao hàng thay thế thành công?")
    ) {
      return;
    }
    setBusyRowId(row.id);
    try {
      await confirmExchangeDelivered(row.id, tenantId);
      toast.success("Đã hoàn tất yêu cầu đổi hàng.");
      await query.refetch();
    } catch (error: unknown) {
      console.error("[admin-after-sales] confirm exchange delivered failed", error);
      toast.error(
        getApiErrorMessage(error, "Không thể hoàn tất yêu cầu đổi hàng."),
      );
    } finally {
      setBusyRowId(null);
    }
  };

  const handleAction = (
    action: AfterSalesRowAction,
    row: AfterSalesRequestRow,
  ) => {
    if (action === "complete_replacement") {
      void completeReplacement(row);
      return;
    }
    if (action === "refund" && !isOwner) return;
    setTarget({ action, row });
  };

  const closeTarget = () => setTarget(null);
  const refreshList = async () => {
    await query.refetch();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader
          title="Đổi trả / Hoàn tiền"
          description="Tiếp nhận, xét duyệt, kiểm hàng, gửi hàng thay thế và hoàn tiền trong một quy trình thống nhất."
        />
        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <Link
            href="/admin/after-sales/report"
            className="flex min-h-10 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-2 text-sm font-semibold text-[var(--app-card-foreground)] shadow-sm transition-colors hover:bg-[var(--app-muted)]"
          >
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
            Báo cáo đổi trả
          </Link>
          <button
            type="button"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
            className="flex min-h-10 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-2 text-sm font-semibold text-[var(--app-card-foreground)] shadow-sm transition-colors hover:bg-[var(--app-muted)] disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${
                query.isFetching
                  ? "animate-spin text-[var(--app-accent-foreground)]"
                  : ""
              }`}
              aria-hidden="true"
            />
            Làm mới
          </button>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto border-b border-[var(--app-border)]">
        {AFTER_SALES_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => list.setTab(tab.id as AfterSalesTabId)}
            className={`flex items-center gap-2 whitespace-nowrap border-b-2 px-3 pb-3 text-sm font-semibold transition-colors ${
              list.tab === tab.id
                ? "border-[var(--app-focus)] text-[var(--app-accent-foreground)]"
                : "border-transparent text-[var(--app-muted-foreground)] hover:text-[var(--app-card-foreground)]"
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                list.tab === tab.id
                  ? "bg-[var(--app-accent)] text-[var(--app-accent-foreground)]"
                  : "bg-[var(--app-muted)] text-[var(--app-muted-foreground)]"
              }`}
            >
              {countForTab(tab)}
            </span>
          </button>
        ))}
      </div>

      <div className="admin-card flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
        <form
          onSubmit={(event) => event.preventDefault()}
          className="relative w-full lg:max-w-md"
        >
          <Search
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-muted-foreground)]"
            aria-hidden="true"
          />
          <input
            type="text"
            placeholder="Tìm theo mã đơn, mã yêu cầu, tên khách hàng..."
            aria-label="Tìm yêu cầu đổi trả hoàn tiền"
            value={list.search}
            onChange={(event) => list.setSearch(event.target.value)}
            className="w-full rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)] py-2 pl-9 pr-4 text-sm text-[var(--app-card-foreground)] focus:border-[var(--app-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)]"
          />
        </form>

        <div className="flex flex-col gap-3 sm:flex-row lg:ml-auto">
          <label className="flex items-center gap-2 text-xs font-semibold text-[var(--app-muted-foreground)]">
            Hình thức
            <select
              value={list.type}
              onChange={(event) => list.setType(event.target.value)}
              className="rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-sm font-normal text-[var(--app-card-foreground)] focus:border-[var(--app-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)]"
            >
              <option value="">Tất cả</option>
              <option value="exchange">
                {afterSalesTypeLabel("exchange")}
              </option>
              <option value="return_refund">
                {afterSalesTypeLabel("return_refund")}
              </option>
              <option value="refund_only">
                {afterSalesTypeLabel("refund_only")}
              </option>
            </select>
          </label>
          {list.hasFilters ? (
            <button
              type="button"
              onClick={list.clearFilters}
              className="rounded-lg border border-[var(--app-border)] px-3 py-2 text-sm font-semibold text-[var(--app-muted-foreground)] transition-colors hover:bg-[var(--app-muted)]"
            >
              Xóa lọc
            </button>
          ) : null}
        </div>
      </div>

      {query.isError ? (
        <div
          role="alert"
          className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-4 py-3 text-sm text-[var(--app-danger)]"
        >
          <p className="font-semibold">
            Không tải được danh sách yêu cầu đổi trả / hoàn tiền.
          </p>
          <p className="mt-1">
            {getApiErrorMessage(
              query.error,
              "Lỗi kết nối hoặc bạn không có quyền xem dữ liệu này.",
            )}
          </p>
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="mt-2 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-card)] px-3 py-1.5 text-xs font-semibold text-[var(--app-danger)]"
          >
            Thử lại
          </button>
        </div>
      ) : null}

      {list.orderId ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--app-info-border)] bg-[var(--app-info-bg)] px-4 py-2.5 text-xs font-medium text-[var(--app-info)]">
          <span>Đang lọc yêu cầu của đơn #{list.orderId}</span>
          <button
            type="button"
            onClick={() => list.setOrderId("")}
            className="rounded-lg border border-[var(--app-info-border)] bg-[var(--app-card)] px-2.5 py-1 text-xs font-semibold text-[var(--app-info)] hover:bg-[var(--app-muted)]"
          >
            Bỏ lọc đơn
          </button>
        </div>
      ) : null}

      <AfterSalesTable
        loading={query.isLoading}
        rows={rows}
        hasFilters={list.hasFilters}
        pageInfo={pageInfo}
        isFetching={query.isFetching}
        canProcess={canProcess}
        isOwner={isOwner}
        busyRowId={busyRowId}
        onPageChange={list.setPage}
        onAction={handleAction}
      />

      {target?.action === "review" || target?.action === "detail" ? (
        <AfterSalesReviewDialog
          tenantId={tenantId}
          request={target.row}
          canProcess={canProcess}
          isOwner={isOwner}
          onClose={closeTarget}
          onChanged={refreshList}
        />
      ) : null}
      {target?.action === "receive" ? (
        <AfterSalesInspectDialog
          tenantId={tenantId}
          request={target.row}
          canRestock={canRestock}
          onClose={closeTarget}
          onChanged={refreshList}
        />
      ) : null}
      {target?.action === "refund" && isOwner ? (
        <AfterSalesRefundDialog
          tenantId={tenantId}
          request={target.row}
          onClose={closeTarget}
          onChanged={refreshList}
        />
      ) : null}
      {target?.action === "replacement" ? (
        <AfterSalesReplacementDialog
          tenantId={tenantId}
          request={target.row}
          isOwner={isOwner}
          onClose={closeTarget}
          onChanged={refreshList}
        />
      ) : null}
    </div>
  );
}
