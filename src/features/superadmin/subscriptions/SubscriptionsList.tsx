"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, RefreshCw, Search, Store, History } from "lucide-react";
import { useDebouncedValue } from "@/hooks/use-debounced-value";
import { useSuperAdminList } from "@/lib/superadmin/api";
import { PERMISSIONS } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
  SA_MUTED,
  SA_PANEL,
  SA_SELECT,
  SA_TD,
  SA_TH,
  SaPagination,
  StatusBadge,
  TableShell,
  type ResourceColumn,
} from "@/components/superadmin/ui";
import { MobileResourceCards, useCompactResource } from "@/components/superadmin/MobileResourceCards";
import { cn } from "@/lib/utils";
import {
  formatSubscriptionDate,
  SUBSCRIPTION_FILTER_OPTIONS,
  SUBSCRIPTION_PER_PAGE,
  type FilterValue,
  type SubscriptionRow,
} from "./types";
import ChangePlanDialog from "./ChangePlanDialog";
import SubscriptionActionDialog, { type SubscriptionActionType } from "./SubscriptionActionDialog";
import SubscriptionHistoryDialog from "./SubscriptionHistoryDialog";

const SEARCH_DEBOUNCE_MS = 300;

export default function SubscriptionsList({
  initialFilter,
  initialPlanId,
  initialStatus,
}: {
  initialFilter: FilterValue;
  initialPlanId: string;
  initialStatus: string;
}) {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.subscriptionsView);
  const canManage = access.can(PERMISSIONS.subscriptionsManage);
  const compact = useCompactResource();

  const [filter, setFilter] = useState<FilterValue>(initialFilter);
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search.trim(), SEARCH_DEBOUNCE_MS);
  const [page, setPage] = useState(1);
  const [planId, setPlanId] = useState(initialPlanId);
  const [status, setStatus] = useState(initialStatus);

  const plansQuery = useSuperAdminList<{ id: number; name: string }>("plans", { extended: 1 }, canView);

  const [changeTarget, setChangeTarget] = useState<SubscriptionRow | null>(null);
  const [pendingAction, setPendingAction] = useState<{
    type: SubscriptionActionType;
    subscription: SubscriptionRow;
  } | null>(null);
  const [historyTarget, setHistoryTarget] = useState<SubscriptionRow | null>(null);

  const activeFilter = filter === "all" ? undefined : filter;
  const list = useSuperAdminList<SubscriptionRow>(
    "subscriptions",
    {
      page,
      per_page: SUBSCRIPTION_PER_PAGE,
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      ...(activeFilter ? { filter: activeFilter } : {}),
      ...(planId ? { plan_id: planId } : {}),
      ...(status ? { status } : {}),
    },
    canView,
  );
  const rows = list.rows;
  const info = list.pageInfo;

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Gói cước & thanh toán" title="Đăng ký gói" />
        <AccessDeniedBlock message="Bạn không có quyền xem đăng ký gói (subscriptions.view)." />
      </div>
    );
  }

  const isInitialLoading = list.isLoading && rows.length === 0;
  const emptyMessage =
    filter === "all" && planId === "" && status === "" && !debouncedSearch
      ? "Chưa có đăng ký gói nào."
      : "Không có đăng ký nào phù hợp với bộ lọc đã chọn.";

  const selectedStatusFilter = (() => {
    if (filter !== "all") {
      const match = SUBSCRIPTION_FILTER_OPTIONS.find(
        (option) => option.filter === filter && option.status === "",
      );
      if (match) return match.value;
    }
    const statusMatch = SUBSCRIPTION_FILTER_OPTIONS.find((option) => option.status === status);
    if (statusMatch) return statusMatch.value;
    if (status === "active" || status === "expired") {
      const dateMatch = SUBSCRIPTION_FILTER_OPTIONS.find((option) => option.filter === status);
      if (dateMatch) return dateMatch.value;
    }
    return "all";
  })();

  const handleStatusFilterChange = (value: string) => {
    const option = SUBSCRIPTION_FILTER_OPTIONS.find((item) => item.value === value);
    if (!option) return;
    setFilter(option.filter);
    setStatus(option.status);
    setPage(1);
  };

  const renderTenant = (row: SubscriptionRow) => (
    <div className="flex min-w-0 max-w-full flex-col items-start gap-1">
      {row.tenant ? (
        <Link
          href={`/superadmin/tenants/${encodeURIComponent(row.tenant.id)}`}
          className={cn("inline-flex min-h-10 max-w-full items-center gap-2 rounded-lg font-medium text-[var(--sa-accent)] hover:underline", SA_FOCUS)}
        >
          <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="min-w-0 whitespace-normal break-words [overflow-wrap:anywhere]">{row.tenant.name || "Cửa hàng chưa đặt tên"}</span>
        </Link>
      ) : (
        <span className={cn("inline-flex min-h-10 items-center gap-2", SA_MUTED)}>
          <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
          Chưa gắn cửa hàng
        </span>
      )}
      {row.tenant ? (
        <Link
          href={`/superadmin/invoices?tenant_id=${encodeURIComponent(row.tenant.id)}`}
          className={cn("inline-flex min-h-9 max-w-full items-center rounded-lg text-xs font-medium text-[var(--sa-accent)] hover:underline", SA_FOCUS)}
        >
          Hóa đơn cửa hàng
        </Link>
      ) : null}
    </div>
  );

  const renderActions = (row: SubscriptionRow) => (
    <div className="flex flex-wrap justify-end gap-1.5">
      <button
        type="button"
        onClick={() => setChangeTarget(row)}
        className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
      >
        Đổi gói
      </button>
      <button
        type="button"
        onClick={() => setPendingAction({ type: "renew", subscription: row })}
        className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
      >
        Gia hạn
      </button>
      <button
        type="button"
        onClick={() => setPendingAction({ type: "cancel", subscription: row })}
        className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
      >
        Hủy
      </button>
      <button
        type="button"
        onClick={() => setHistoryTarget(row)}
        aria-label={`Lịch sử đăng ký ${row.id}`}
        title="Lịch sử đăng ký"
        className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
      >
        <History className="h-3.5 w-3.5" aria-hidden="true" />
        Lịch sử
      </button>
    </div>
  );

  const mobileColumns: ResourceColumn<SubscriptionRow>[] = [
    { key: "tenant", header: "Cửa hàng", render: renderTenant },
    { key: "plan", header: "Gói", render: (row) => row.plan?.name?.trim() || "Chưa gán gói" },
    { key: "status", header: "Trạng thái", render: (row) => <StatusBadge status={row.status} /> },
    { key: "starts", header: "Bắt đầu", render: (row) => formatSubscriptionDate(row.starts_at, "—") },
    { key: "expires", header: "Hết hạn", render: (row) => formatSubscriptionDate(row.expires_at, "Không thời hạn") },
    ...(canManage ? [{ key: "actions", header: "Thao tác", render: renderActions }] : []),
  ];

  return (
    <section className="mx-auto w-full max-w-6xl space-y-5">
      <PageHeader
        eyebrow="Gói cước & thanh toán"
        title="Đăng ký gói"
        description="Theo dõi gói dịch vụ, trạng thái và thời hạn của từng cửa hàng. Nâng/hạ gói dùng chung luồng cấp gói của cửa hàng để giữ một gói hiệu lực."
        actions={
          <button
            type="button"
            onClick={() => void list.refetch()}
            disabled={list.isFetching}
            aria-label="Làm mới danh sách đăng ký gói"
            className={cn(SA_BTN_SECONDARY, SA_FOCUS)}
          >
            {list.isFetching ? (
              <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
            ) : (
              <RefreshCw className="h-4 w-4" aria-hidden="true" />
            )}
            Làm mới
          </button>
        }
      />

      <div className="flex flex-col gap-3 lg:flex-row lg:items-end">
        <div className="flex min-w-0 flex-col gap-1 lg:w-72">
          <label htmlFor="subscription-search" className={SA_LABEL}>
            Tìm kiếm
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sa-muted)]" aria-hidden="true" />
            <input
              id="subscription-search"
              type="search"
              placeholder="Tìm theo tên hoặc mã cửa hàng, tên gói…"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              className={cn(SA_INPUT, "h-11 pl-9", SA_FOCUS)}
            />
          </div>
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="plan-filter" className="text-xs font-semibold uppercase tracking-wide text-[var(--sa-muted)]">
            Gói cước
          </label>
          <select
            id="plan-filter"
            value={planId}
            onChange={(event) => {
              setPlanId(event.target.value);
              setPage(1);
            }}
            disabled={plansQuery.isLoading}
            aria-busy={plansQuery.isLoading}
            className={cn(SA_SELECT, "w-full sm:w-56", SA_FOCUS)}
          >
            <option value="">Tất cả gói</option>
            {plansQuery.rows.map((plan) => (
              <option key={plan.id} value={String(plan.id)}>
                {plan.name}
              </option>
            ))}
          </select>
          {plansQuery.isLoading ? (
            <p className={cn("text-xs", SA_MUTED)}>Đang tải danh sách gói cước…</p>
          ) : plansQuery.isError ? (
            <p role="status" className="text-xs text-[var(--sa-danger)]">Không tải được danh sách gói cước.</p>
          ) : null}
        </div>
        <div className="flex flex-col gap-1">
          <label htmlFor="status-filter" className="text-xs font-semibold uppercase tracking-wide text-[var(--sa-muted)]">
            Trạng thái đăng ký
          </label>
          <select
            id="status-filter"
            value={selectedStatusFilter}
            onChange={(event) => handleStatusFilterChange(event.target.value)}
            className={cn(SA_SELECT, "w-full sm:w-56", SA_FOCUS)}
          >
            {SUBSCRIPTION_FILTER_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {list.isError ? (
        <ErrorBlock
          error={list.error}
          title="Không tải được danh sách đăng ký gói"
          onRetry={() => void list.refetch()}
          retrying={list.isFetching}
        />
      ) : (
        <div className={cn(SA_PANEL, "overflow-hidden")}>
          {compact ? (
            isInitialLoading ? <LoadingBlock label="Đang tải danh sách đăng ký gói…" /> :
            rows.length === 0 ? <EmptyBlock>{emptyMessage}</EmptyBlock> : (
              <MobileResourceCards
                label="Danh sách đăng ký gói"
                itemLabel="đăng ký"
                rows={rows}
                columns={mobileColumns}
                rowKey={(row) => row.id}
                layout={{ summaryKeys: ["tenant", "plan", "status", "expires"], wideKeys: ["tenant", "expires"], showRowId: true }}
              />
            )
          ) : (
          <TableShell label="Danh sách đăng ký gói">
            <table className="w-full min-w-[860px] border-collapse text-left text-sm">
              <thead className="bg-[var(--sa-panel-raised)]">
                <tr>
                  <th scope="col" className={SA_TH}>Cửa hàng</th>
                  <th scope="col" className={SA_TH}>Gói</th>
                  <th scope="col" className={SA_TH}>Trạng thái</th>
                  <th scope="col" className={SA_TH}>Bắt đầu</th>
                  <th scope="col" className={SA_TH}>Hết hạn</th>
                  {canManage ? <th scope="col" className={cn(SA_TH, "text-right")}>Thao tác</th> : null}
                </tr>
              </thead>
              <tbody>
                {isInitialLoading ? (
                  <tr>
                    <td colSpan={canManage ? 6 : 5} className={cn(SA_TD, "py-10 text-center", SA_MUTED)}>
                      <span role="status" className="inline-flex items-center gap-2">
                        <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                        Đang tải danh sách đăng ký gói…
                      </span>
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={canManage ? 6 : 5} className={cn(SA_TD, "py-10 text-center", SA_MUTED)}>
                      {emptyMessage}
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr key={row.id} className="border-b border-[var(--sa-border)] last:border-0">
                      <td className={SA_TD}>{renderTenant(row)}</td>
                      <td className={SA_TD}>{row.plan?.name?.trim() || "Chưa gán gói"}</td>
                      <td className={SA_TD}><StatusBadge status={row.status} /></td>
                      <td className={cn(SA_TD, "whitespace-nowrap", SA_MUTED)}>
                        {formatSubscriptionDate(row.starts_at, "—")}
                      </td>
                      <td className={cn(SA_TD, "whitespace-nowrap", SA_MUTED)}>
                        {formatSubscriptionDate(row.expires_at, "Không thời hạn")}
                      </td>
                      {canManage ? (
                        <td className={cn(SA_TD, "text-right")}>{renderActions(row)}</td>
                      ) : null}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </TableShell>
          )}
          {info && rows.length > 0 ? (
            <SaPagination
              page={info.page}
              lastPage={info.lastPage}
              perPage={info.perPage}
              total={info.total}
              itemLabel="đăng ký"
              busy={list.isFetching}
              onPageChange={setPage}
            />
          ) : null}
        </div>
      )}

      {changeTarget ? (
        <ChangePlanDialog
          key={`change-${changeTarget.id}`}
          subscription={changeTarget}
          plans={plansQuery.rows}
          onClose={() => setChangeTarget(null)}
          onDone={() => {
            setChangeTarget(null);
            void list.refetch();
          }}
        />
      ) : null}

      {pendingAction ? (
        <SubscriptionActionDialog
          key={`action-${pendingAction.type}-${pendingAction.subscription.id}`}
          type={pendingAction.type}
          subscription={pendingAction.subscription}
          onClose={() => setPendingAction(null)}
          onDone={() => {
            setPendingAction(null);
            void list.refetch();
          }}
        />
      ) : null}

      {historyTarget ? (
        <SubscriptionHistoryDialog
          key={`history-${historyTarget.id}`}
          subscription={historyTarget}
          onClose={() => setHistoryTarget(null)}
        />
      ) : null}
    </section>
  );
}

export function SubscriptionsFallback() {
  return (
    <section className="space-y-4" aria-busy="true">
      <PageHeader title="Đăng ký gói" />
      <LoadingBlock label="Đang tải…" />
    </section>
  );
}
