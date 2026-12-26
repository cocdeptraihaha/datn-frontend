"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2, RefreshCw, Store, History } from "lucide-react";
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
  SUBSCRIPTION_STATUS_FILTER_OPTIONS,
  type FilterValue,
  type SubscriptionRow,
} from "./types";
import ChangePlanDialog from "./ChangePlanDialog";
import SubscriptionActionDialog, { type SubscriptionActionType } from "./SubscriptionActionDialog";
import SubscriptionHistoryDialog from "./SubscriptionHistoryDialog";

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
    filter === "all" && planId === ""
      ? "Chưa có đăng ký gói nào."
      : "Không có đăng ký nào phù hợp với bộ lọc đã chọn.";

  const handleFilterChange = (next: FilterValue) => {
    setFilter(next);
    setPage(1);
  };

  const renderTenant = (row: SubscriptionRow) => (
    <>
      {row.tenant ? (
        <Link
          href={`/superadmin/tenants/${encodeURIComponent(row.tenant.id)}`}
          className={cn("inline-flex min-h-10 items-center gap-2 rounded-lg font-medium text-[var(--sa-accent)] hover:underline", SA_FOCUS)}
        >
          <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span className="break-words">{row.tenant.name || "Cửa hàng chưa đặt tên"}</span>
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
          className={cn("mt-0.5 inline-flex min-h-9 items-center rounded-lg text-xs font-medium text-[var(--sa-accent)] hover:underline", SA_FOCUS)}
        >
          Hóa đơn cửa hàng
        </Link>
      ) : null}
    </>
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
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            className={cn(SA_SELECT, "w-full sm:w-56", SA_FOCUS)}
          >
            {SUBSCRIPTION_STATUS_FILTER_OPTIONS.map((option) => (
              <option key={option.value || "all"} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        <div role="group" aria-label="Lọc theo trạng thái" className="flex flex-wrap gap-2">
          {SUBSCRIPTION_FILTER_OPTIONS.map((option) => {
            const isActive = filter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => handleFilterChange(option.value)}
                className={cn(
                  "inline-flex min-h-11 items-center rounded-full border px-3.5 text-sm font-medium transition",
                  SA_FOCUS,
                  isActive
                    ? "border-[var(--sa-accent)] bg-[var(--sa-accent)] text-[var(--sa-on-accent)]"
                    : "border-[var(--sa-border)] bg-[var(--sa-panel)] text-[var(--sa-text)] hover:bg-[var(--sa-panel-raised)]",
                )}
              >
                {option.label}
              </button>
            );
          })}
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
