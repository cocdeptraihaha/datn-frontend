"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Building2,
  Filter,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  CheckCircle2,
} from "lucide-react";
import { useSuperAdminList } from "@/lib/superadmin/api";
import { PERMISSIONS } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  PageHeader,
  Panel,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_MUTED,
  SA_PANEL,
  SA_SELECT,
  SA_TD,
  SA_TH,
  SaPagination,
  StatusBadge,
  TableShell,
} from "@/components/superadmin/ui";
import StorefrontLink from "@/components/superadmin/StorefrontLink";
import { cn } from "@/lib/utils";
import {
  ownerOf,
  tenantLabel,
  type PlanItem,
  type TenantItem,
} from "./types";
import AssignSubscriptionDialog from "./AssignSubscriptionDialog";
import TenantStatusDialog from "./TenantStatusDialog";
import CreateTenantDialog from "./CreateTenantDialog";
import { useTenantList } from "./tenant-status";

const PER_PAGE = 15;
const FOCUS = SA_FOCUS;

export default function TenantsList({
  initialStatus,
  initialSubscription,
}: {
  initialStatus: string;
  initialSubscription: string;
}) {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.tenantsView);
  const canManage = access.can(PERMISSIONS.tenantsManage);
  const canCreate = access.can(PERMISSIONS.tenantsCreate);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [subscriptionFilter, setSubscriptionFilter] = useState(initialSubscription);
  const [page, setPage] = useState(1);

  const [assignTenant, setAssignTenant] = useState<TenantItem | null>(null);
  const [statusTarget, setStatusTarget] = useState<{ tenant: TenantItem; nextStatus: "active" | "suspended" } | null>(null);
  const [createOpen, setCreateOpen] = useState(false);

  const params = useMemo(() => {
    const next: Record<string, string | number> = { page, per_page: PER_PAGE };
    if (search.trim()) next.search = search.trim();
    if (statusFilter) next.status = statusFilter;
    if (subscriptionFilter) next.subscription_status = subscriptionFilter;
    return next;
  }, [page, search, statusFilter, subscriptionFilter]);

  const tenantsQuery = useTenantList(params, canView);
  const plansQuery = useSuperAdminList<PlanItem>("plans", undefined, canView);
  const tenants = tenantsQuery.rows;
  const plans = plansQuery.rows;
  const loading = tenantsQuery.isLoading;

  useEffect(() => {
    if (!tenantsQuery.isError) return;
    console.error("[superadmin/tenants] list error", tenantsQuery.error);
  }, [tenantsQuery.isError, tenantsQuery.error]);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Quản lý nền tảng" title="Cửa hàng (Tenants)" />
        <AccessDeniedBlock message="Bạn không có quyền xem danh sách cửa hàng (tenants.view)." />
      </div>
    );
  }

  const refreshAll = () => {
    void tenantsQuery.refetch();
    void plansQuery.refetch();
  };

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Quản lý nền tảng"
        title="Cửa hàng (Tenants)"
        description="Danh sách cửa hàng đã cấp cho chủ sở hữu, tên miền, gói dịch vụ và trạng thái vận hành. Tenant dự phòng trong pool không xuất hiện tại đây."
        actions={
          <>
            {canCreate ? (
              <button type="button" onClick={() => setCreateOpen(true)} className={cn(SA_BTN, FOCUS)}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                Tạo cửa hàng
              </button>
            ) : null}
            <button
              type="button"
              onClick={refreshAll}
              disabled={tenantsQuery.isFetching}
              className={cn(SA_BTN_SECONDARY, FOCUS)}
            >
              <RefreshCw className={cn("h-4 w-4", tenantsQuery.isFetching && "motion-safe:animate-spin")} aria-hidden="true" />
              Làm mới
            </button>
          </>
        }
      />

      <Panel title="Tìm kiếm & lọc" description="Lọc theo mã, tên miền, chủ sở hữu, trạng thái cửa hàng và trạng thái đăng ký.">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4 md:items-end">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setPage(1);
              void tenantsQuery.refetch();
            }}
            className="md:col-span-2"
          >
            <label htmlFor="tenant-search" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--sa-muted)]">
              Tìm kiếm
            </label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--sa-muted)]" aria-hidden="true" />
              <input
                id="tenant-search"
                type="search"
                placeholder="Tìm theo mã, tên miền, email chủ sở hữu…"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                className={cn(SA_INPUT, "h-11 pl-9", FOCUS)}
              />
            </div>
          </form>
          <div>
            <label htmlFor="tenant-status-filter" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--sa-muted)]">
              Trạng thái cửa hàng
            </label>
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 shrink-0 text-[var(--sa-muted)]" aria-hidden="true" />
              <select
                id="tenant-status-filter"
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
                className={cn(SA_SELECT, "h-11", FOCUS)}
              >
                <option value="">Tất cả trạng thái</option>
                <option value="active">Đang hoạt động</option>
                <option value="suspended">Tạm khóa</option>
              </select>
            </div>
          </div>
          <div>
            <label htmlFor="tenant-sub-filter" className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[var(--sa-muted)]">
              Trạng thái đăng ký
            </label>
            <select
              id="tenant-sub-filter"
              value={subscriptionFilter}
              onChange={(event) => {
                setSubscriptionFilter(event.target.value);
                setPage(1);
              }}
              className={cn(SA_SELECT, "h-11", FOCUS)}
            >
              <option value="">Tất cả đăng ký</option>
              <option value="trialing">Dùng thử</option>
              <option value="expired">Hết hạn</option>
              <option value="active">Đang hiệu lực</option>
              <option value="none">Chưa gán gói</option>
            </select>
          </div>
        </div>
      </Panel>

      {loading ? (
        <LoadingBlock label="Đang tải danh sách cửa hàng…" />
      ) : tenantsQuery.isError ? (
        <ErrorBlock
          error={tenantsQuery.error}
          title="Không tải được danh sách cửa hàng"
          onRetry={() => void tenantsQuery.refetch()}
          retrying={tenantsQuery.isFetching}
        />
      ) : tenants.length === 0 ? (
        <EmptyBlock>
          <Building2 className="h-8 w-8 text-[var(--sa-muted)]" aria-hidden="true" />
          <p>Không tìm thấy cửa hàng nào.</p>
          <p className="text-xs">Thử từ khóa khác hoặc xóa bộ lọc.</p>
        </EmptyBlock>
      ) : (
        <div className={cn(SA_PANEL, "overflow-hidden")}>
          <TableShell label="Danh sách cửa hàng">
            <table className="w-full min-w-[900px] border-collapse text-left text-sm">
              <thead className="bg-[var(--sa-panel-raised)]">
                <tr>
                  <th scope="col" className={SA_TH}>Cửa hàng</th>
                  <th scope="col" className={SA_TH}>Tên miền</th>
                  <th scope="col" className={SA_TH}>Chủ sở hữu</th>
                  <th scope="col" className={SA_TH}>Gói SaaS</th>
                  <th scope="col" className={SA_TH}>Trạng thái cửa hàng</th>
                  <th scope="col" className={cn(SA_TH, "text-right")}>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {tenants.map((tenant) => {
                  const domain = tenant.domains?.[0]?.domain;
                  const owner = ownerOf(tenant);
                  const label = tenantLabel(tenant);
                  const plan = tenant.active_subscription?.plan;
                  return (
                    <tr key={tenant.id} className="border-b border-[var(--sa-border)] last:border-0">
                      <td className={SA_TD}>
                        <Link
                          href={`/superadmin/tenants/${encodeURIComponent(tenant.id)}`}
                          title={label}
                          className={cn("block max-w-[240px] truncate font-medium text-[var(--sa-accent)] hover:underline", FOCUS)}
                        >
                          {label}
                        </Link>
                        <span className={cn("mt-0.5 block text-xs", SA_MUTED)}>
                          Tạo: {tenant.created_at ? new Date(tenant.created_at).toLocaleDateString("vi-VN") : "—"}
                        </span>
                      </td>
                      <td className={cn(SA_TD, SA_MUTED)}>
                        {domain ? (
                          <StorefrontLink domain={domain} />
                        ) : (
                          <span className="text-xs">Chưa gắn domain</span>
                        )}
                      </td>
                      <td className={SA_TD}>
                        {owner ? (
                          <div>
                            <div className="text-xs font-semibold">{owner.name || "Chưa đặt tên"}</div>
                            <div className={cn("text-xs", SA_MUTED)}>{owner.email}</div>
                          </div>
                        ) : (
                          <span className={cn("text-xs", SA_MUTED)}>Chưa liên kết</span>
                        )}
                      </td>
                      <td className={SA_TD}>
                        {plan ? (
                          <span className="inline-flex items-center gap-1.5 rounded-md border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-2.5 py-1 text-xs font-semibold">
                            <CheckCircle2 className="h-3.5 w-3.5 text-[var(--sa-accent)]" aria-hidden="true" />
                            {plan.name}
                          </span>
                        ) : (
                          <span className={cn("text-xs", SA_MUTED)}>Chưa gán gói</span>
                        )}
                        {tenant.active_subscription?.status ? (
                          <div className={cn("mt-1 text-xs", SA_MUTED)}>
                            Đăng ký: {tenant.active_subscription.status}
                          </div>
                        ) : null}
                      </td>
                      <td className={SA_TD}>
                        <StatusBadge status={tenant.status} />
                      </td>
                      <td className={cn(SA_TD, "text-right")}>
                        <div className="flex flex-wrap justify-end gap-2">
                          <Link
                            href={`/superadmin/tenants/${encodeURIComponent(tenant.id)}`}
                            className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", FOCUS)}
                          >
                            Chi tiết
                          </Link>
                          {canManage ? (
                            <>
                              <button
                                type="button"
                                onClick={() => setAssignTenant(tenant)}
                                className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", FOCUS)}
                              >
                                Gán Gói
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setStatusTarget({
                                    tenant,
                                    nextStatus: tenant.status === "active" ? "suspended" : "active",
                                  })
                                }
                                className={cn(
                                  tenant.status === "active" ? SA_BTN_SECONDARY : SA_BTN_SECONDARY,
                                  "min-h-9 border-[color:var(--sa-border)] px-2.5 text-xs",
                                  FOCUS,
                                )}
                              >
                                {tenant.status === "active" ? (
                                  <>
                                    <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" /> Khóa Store
                                  </>
                                ) : (
                                  "Mở Khóa"
                                )}
                              </button>
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </TableShell>
          {tenantsQuery.pageInfo ? (
            <SaPagination
              page={tenantsQuery.pageInfo.page}
              lastPage={tenantsQuery.pageInfo.lastPage}
              perPage={tenantsQuery.pageInfo.perPage}
              total={tenantsQuery.pageInfo.total}
              itemLabel="cửa hàng"
              busy={tenantsQuery.isFetching}
              onPageChange={setPage}
            />
          ) : null}
        </div>
      )}

      {assignTenant ? (
        <AssignSubscriptionDialog
          key={`assign-${assignTenant.id}`}
          tenant={assignTenant}
          plans={plans}
          onClose={() => setAssignTenant(null)}
          onDone={() => {
            setAssignTenant(null);
            void tenantsQuery.refetch();
          }}
        />
      ) : null}

      {statusTarget ? (
        <TenantStatusDialog
          key={`status-${statusTarget.tenant.id}-${statusTarget.nextStatus}`}
          tenant={statusTarget.tenant}
          nextStatus={statusTarget.nextStatus}
          onClose={() => setStatusTarget(null)}
          onDone={() => {
            setStatusTarget(null);
          }}
        />
      ) : null}

      {createOpen ? (
        <CreateTenantDialog
          plans={plans}
          onClose={() => setCreateOpen(false)}
          onDone={() => {
            setCreateOpen(false);
            setPage(1);
            void tenantsQuery.refetch();
          }}
        />
      ) : null}
    </div>
  );
}

export function TenantsFallback() {
  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Quản lý nền tảng" title="Cửa hàng (Tenants)" />
      <LoadingBlock label="Đang tải bộ lọc…" />
    </div>
  );
}
