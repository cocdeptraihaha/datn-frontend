"use client";

import DomainsList from "../domains/DomainsList";
import DomainCell from "./DomainCell";
import { groupDomains, matchesDomain } from "./groupDomains";
import type { DomainItem } from "../domains/types";
import { useSuperAdminList } from "@/lib/superadmin/api";
import { useMemo, useState } from "react";
import Link from "next/link";
import { Gauge, RefreshCw } from "lucide-react";
import {
  isApiUnavailable,
  useSuperAdminSingleton,
} from "@/lib/superadmin/api";
import { PERMISSIONS } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
  ApiUnavailableBlock,
  ErrorBlock,
  LoadingBlock,
  Notice,
  PageHeader,
  Panel,
  ResourceTable,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
  SA_MUTED,
  SA_SELECT,
  StatusBadge,
  type ResourceColumn,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import { formatPlanLimit } from "@/lib/plan-entitlement-display";
import {
  formatUsage,
  formatMonitoringUsage,
  limitSource,
  readLimit,
  readRemaining,
  readUsage,
  RESOURCE_DEFINITIONS,
  resourceDateTime as dateTime,
  resourceRowStatus as rowStatus,
  resourceReportActive,
  type ResourceRow,
  type ResourcesPayload,
} from "./types";
import ResourceLimitDialog from "./ResourceLimitDialog";

export default function ResourceUsagePage() {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.resourceUsageView);
  const canManage = access.can(PERMISSIONS.resourceUsageManage);

  const query = useSuperAdminSingleton<ResourcesPayload>("resources", undefined, canView);
  const tenantsData = query.data?.tenants;
  const canDomains = access.can(PERMISSIONS.domainsView);
  const domains = useSuperAdminList<DomainItem>(
    "domains",
    undefined,
    canDomains && canView,
  );
  const byTenant = useMemo(
    () => (canDomains ? groupDomains(domains.rows) : groupDomains([])),
    [canDomains, domains.rows],
  );
  const refreshAll = () => {
    void query.refetch();
    if (canDomains) void domains.refetch();
  };

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const rows = useMemo(() => {
    const allRows = tenantsData ?? [];
    const needle = search.trim().toLowerCase();
    return allRows.filter((row) => {
      const id = String(row.tenant?.id ?? "");
      const name = row.tenant?.name || "";
      if (needle && ![id, name].join(" ").toLowerCase().includes(needle) && !matchesDomain(byTenant.get(id), needle)) return false;
      if (statusFilter && rowStatus(row).status !== statusFilter) return false;
      return true;
    });
  }, [tenantsData, search, statusFilter, byTenant]);

  const [editTarget, setEditTarget] = useState<ResourceRow | null>(null);

  if (!canView && canDomains) return <DomainsList />;
  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Quản lý nền tảng" title="Tài nguyên cửa hàng" />
        <AccessDeniedBlock message="Bạn không có quyền xem tài nguyên (operations.view)." />
      </div>
    );
  }

  const columns: ResourceColumn<ResourceRow>[] = [
    {
      key: "tenant",
      header: "Cửa hàng",
      render: (row) => {
        const id = row.tenant?.id ? String(row.tenant.id) : "";
        return (
          <div>
            {id ? (
              <Link
                href={`/superadmin/tenants/${encodeURIComponent(id)}`}
                className={cn("font-medium text-[var(--sa-accent)] hover:underline", SA_FOCUS)}
              >
                {row.tenant?.name?.trim() || id}
              </Link>
            ) : (
              <p className="font-medium">{row.tenant?.name?.trim() || "—"}</p>
            )}
            <div className="mt-0.5 flex flex-wrap items-center gap-2">
              {row.tenant?.status ? <StatusBadge status={row.tenant.status} /> : null}
              {id ? <span className={cn("font-mono text-xs", SA_MUTED)}>{id}</span> : null}
            </div>
          </div>
        );
      },
    },
    {
      key: "domains",
      header: "Tên miền (chỉ theo dõi)",
      render: (row) => (
        <div className="min-w-0 space-y-1">
          {canDomains ? (
            domains.isLoading ? "Đang tải..." : domains.isError ? (
              <button type="button" className={SA_FOCUS} onClick={() => void domains.refetch()}>Thử lại</button>
            ) : (
              <DomainCell
                items={byTenant.get(String(row.tenant?.id ?? "")) ?? []}
                canManage={access.can(PERMISSIONS.domainsManage)}
                refresh={() => void domains.refetch()}
              />
            )
          ) : null}
          <p className={cn("text-xs", SA_MUTED)}>{formatMonitoringUsage(row, "domains")}</p>
          {typeof readLimit(row, "domains") === "number" ? (
            <p className={cn("text-xs", SA_MUTED)}>Ngưỡng cũ: {formatPlanLimit(readLimit(row, "domains"))} (không chặn tăng)</p>
          ) : null}
        </div>
      ),
    },
    ...RESOURCE_DEFINITIONS.filter((resource) => resource.key !== "domains").map((resource) => ({
      key: resource.key,
      header: resource.label + (resource.monitoring ? " (chỉ theo dõi)" : ""),
      render: (row: ResourceRow) => {
        const source = limitSource(row, resource.key);
        const remaining = readRemaining(row, resource.key);
        if (resource.monitoring) {
          return (
            <div className="space-y-1 text-xs tabular-nums">
              <p>{formatMonitoringUsage(row, resource.key, resource.unit)}</p>
              {typeof readLimit(row, resource.key) === "number" ? (
                <p className={SA_MUTED}>Ngưỡng cũ: {formatPlanLimit(readLimit(row, resource.key), resource.unit)} (không chặn tăng)</p>
              ) : null}
              {row.report?.sources?.database_mb === "estimate" ? <p className={SA_MUTED}>Ước tính</p> : null}
            </div>
          );
        }
        return (
          <div className="space-y-1 text-xs tabular-nums">
            <p>{formatUsage(readUsage(row, resource.key), readLimit(row, resource.key), resource.unit, resourceReportActive(row))}</p>
            {source ? <p className={SA_MUTED}>{source}{typeof remaining === "number" ? " · Còn " + formatPlanLimit(remaining, resource.unit) : ""}</p> : null}
          </div>
        );
      },
    })),
    {
      key: "status",
      header: "Trạng thái",
      render: (row) => {
        const status = rowStatus(row);
        return (
          <StatusBadge
            status={status.status === "ok" ? "active" : status.status === "near" || status.status === "unknown" ? "pending" : "failed"}
            label={status.label}
          />
        );
      },
    },
  ];
  if (canManage) {
    columns.push({
      key: "actions",
      header: "Thao tác",
      headerClassName: "text-right",
      className: "text-right",
      render: (row) => (
        <button type="button" onClick={() => setEditTarget(row)} className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}>
          <Gauge className="h-3.5 w-3.5" aria-hidden="true" /> Hạn mức
        </button>
      ),
    });
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Quản lý nền tảng"
        title="Tài nguyên cửa hàng"
        description="Theo dõi tài nguyên và hạn mức sử dụng của cửa hàng."
        actions={
          <button type="button" onClick={refreshAll} disabled={query.isFetching || (canDomains && domains.isFetching)} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
            <RefreshCw className={cn("h-4 w-4", query.isFetching && "motion-safe:animate-spin")} aria-hidden="true" /> Làm mới
          </button>
        }
      />

      <Notice tone="muted">
        Hạn mức sản phẩm, nhân viên và media lấy từ gói còn hiệu lực hoặc ngoại lệ rõ ràng theo cửa hàng. Gói hết hiệu lực không được cấp thêm tài nguyên; ngoại lệ không thay thế gói hợp lệ. Database và tên miền chỉ theo dõi, không chặn tăng tài nguyên.
      </Notice>

      {query.data?.generated_at ? (
        <p className={cn("text-xs", SA_MUTED)}>Dữ liệu cập nhật: {dateTime(query.data.generated_at)}</p>
      ) : null}

      <Panel title="Bộ lọc tài nguyên">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="usage-search" className={SA_LABEL}>Tìm cửa hàng</label>
            <input
              id="usage-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
              placeholder={canDomains ? "Tên, mã cửa hàng hoặc tên miền…" : "Tên hoặc mã cửa hàng…"}
            />
          </div>
          <div>
            <label htmlFor="usage-status" className={SA_LABEL}>Tình trạng</label>
            <select
              id="usage-status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="">Tất cả</option>
              <option value="over">Vượt hạn mức</option>
              <option value="near">Gần hoặc đã hết hạn mức (≥80%)</option>
              <option value="ok">Trong ngưỡng</option>
              <option value="invalid">Gói không hiệu lực</option>
              <option value="unknown">Chưa xác minh / thiếu dữ liệu</option>
            </select>
          </div>
        </div>
      </Panel>

      {query.isLoading ? (
        <LoadingBlock label="Đang tải tài nguyên…" />
      ) : query.isError ? (
        isApiUnavailable(query.error) ? (
          <ApiUnavailableBlock endpoint="GET /superadmin/resources" onRetry={() => void query.refetch()} retrying={query.isFetching} />
        ) : (
          <ErrorBlock error={query.error} title="Không tải được tài nguyên" onRetry={() => void query.refetch()} retrying={query.isFetching} />
        )
      ) : (
        <ResourceTable
          label="Mức sử dụng tài nguyên theo cửa hàng"
          rows={rows}
          columns={columns}
          rowKey={(row) => String(row.tenant?.id ?? "")}
          loading={false}
          error={null}
          isFetching={query.isFetching}
          onRetry={() => void query.refetch()}
          itemLabel="cửa hàng"
          emptyMessage="Không có dữ liệu tài nguyên nào."
          minWidth={1120}
        />
      )}

      {editTarget ? (
        <ResourceLimitDialog
          key={`limit-${editTarget.tenant?.id ?? ""}`}
          row={editTarget}
          onClose={() => setEditTarget(null)}
          onDone={() => {
            setEditTarget(null);
            void query.refetch();
          }}
        />
      ) : null}
    </div>
  );
}
