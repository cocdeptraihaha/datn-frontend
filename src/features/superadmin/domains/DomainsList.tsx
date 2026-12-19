"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus, RefreshCw, Trash2 } from "lucide-react";
import { useSuperAdminList } from "@/lib/superadmin/api";
import { PERMISSIONS } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
  Notice,
  PageHeader,
  Panel,
  ResourceTable,
  SA_BTN,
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
import {
  domainDateTime as dateTime,
  domainKindLabel as kindLabel,
  type DomainAction,
  type DomainItem,
  type TenantOption,
} from "./types";
import AddDomainDialog from "./AddDomainDialog";
import DomainActionDialog from "./DomainActionDialog";

export default function DomainsList() {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.domainsView);
  const canManage = access.can(PERMISSIONS.domainsManage);

  const [search, setSearch] = useState("");
  const [kindFilter, setKindFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const list = useSuperAdminList<DomainItem>("domains", undefined, canView);
  const tenantsQuery = useSuperAdminList<TenantOption>(
    "tenants",
    { per_page: 100 },
    canView && canManage,
  );

  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return list.rows.filter((domain) => {
      if (query) {
        const haystack = `${domain.domain || ""} ${domain.tenant?.name || ""} ${domain.tenant_id || ""}`.toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      if (kindFilter && (domain.kind || "") !== kindFilter) return false;
      if (statusFilter && (domain.status || "pending") !== statusFilter) return false;
      return true;
    });
  }, [list.rows, search, kindFilter, statusFilter]);

  const [addOpen, setAddOpen] = useState(false);
  const [actionTarget, setActionTarget] = useState<DomainAction | null>(null);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Quản lý nền tảng" title="Tên miền" />
        <AccessDeniedBlock message="Bạn không có quyền xem tên miền (tenants.view)." />
      </div>
    );
  }

  const columns: ResourceColumn<DomainItem>[] = [
    {
      key: "domain",
      header: "Tên miền",
      render: (domain) => (
        <div>
          <p className="break-all font-mono text-sm font-semibold">{domain.domain || "—"}</p>
          <p className={cn("mt-0.5 text-xs", SA_MUTED)}>Tạo: {dateTime(domain.created_at)}</p>
          {domain.verification_token && (domain.status || "pending") !== "verified" ? (
            <p className={cn("mt-1 max-w-[320px] break-all font-mono text-[11px]", SA_MUTED)}>
              TXT _tenantify-verify.{domain.domain} = {domain.verification_token}
            </p>
          ) : null}
        </div>
      ),
    },
    {
      key: "tenant",
      header: "Cửa hàng",
      render: (domain) => {
        const id = domain.tenant?.id ?? domain.tenant_id;
        if (!id) return <span className={cn("text-xs", SA_MUTED)}>Chưa gắn cửa hàng</span>;
        return (
          <div>
            <Link
              href={`/superadmin/tenants/${encodeURIComponent(String(id))}`}
              className={cn("font-medium text-[var(--sa-accent)] hover:underline", SA_FOCUS)}
            >
              {domain.tenant?.name?.trim() || String(id)}
            </Link>
            {domain.tenant?.status ? <div><StatusBadge status={domain.tenant.status} /></div> : null}
          </div>
        );
      },
    },
    {
      key: "kind",
      header: "Loại",
      render: (domain) => <span className="text-xs">{kindLabel(domain.kind)}</span>,
    },
    {
      key: "dns",
      header: "Xác minh DNS",
      render: (domain) => {
        const status = (domain.status || "pending").toLowerCase();
        return (
          <div>
            <StatusBadge
              status={status === "verified" ? "verified" : status === "failed" ? "failed" : "pending"}
              label={status === "verified" ? "Đã xác minh" : status === "failed" ? "Thất bại" : "Chờ xác minh"}
            />
            {domain.verified_at ? (
              <p className={cn("mt-1 text-xs", SA_MUTED)}>{dateTime(domain.verified_at)}</p>
            ) : null}
          </div>
        );
      },
    },
    {
      key: "ssl",
      header: "SSL",
      render: (domain) => (
        <div>
          <StatusBadge status={domain.ssl_status || "pending"} />
          {domain.ssl_error ? (
            <p className="mt-1 max-w-[200px] break-words text-xs text-[var(--sa-danger)]">{domain.ssl_error}</p>
          ) : null}
        </div>
      ),
    },
  ];
  if (canManage) {
    columns.push({
      key: "actions",
      header: "Thao tác",
      headerClassName: "text-right",
      className: "text-right",
      render: (domain) => {
        const isCustom = domain.kind === "custom";
        const verified = (domain.status || "").toLowerCase() === "verified";
        return (
          <div className="flex flex-wrap justify-end gap-1.5">
            {isCustom ? (
              <button
                type="button"
                onClick={() => setActionTarget({ kind: "verify", domain })}
                className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
              >
                {verified ? "Kiểm tra lại DNS" : "Xác minh DNS"}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setActionTarget({ kind: "check-ssl", domain })}
              className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
            >
              Kiểm tra SSL
            </button>
            {isCustom ? (
              <button
                type="button"
                onClick={() => setActionTarget({ kind: "delete", domain })}
                aria-label={`Xóa tên miền ${domain.domain || domain.id}`}
                className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" /> Xóa
              </button>
            ) : null}
          </div>
        );
      },
    });
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Quản lý nền tảng"
        title="Tên miền"
        description="Quản lý subdomain, custom domain, xác minh DNS và trạng thái SSL. Custom domain mới tạo ở trạng thái chờ; chỉ được định tuyến sau khi xác minh bản ghi TXT."
        actions={
          <>
            {canManage ? (
              <button type="button" onClick={() => setAddOpen(true)} className={cn(SA_BTN, SA_FOCUS)}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Thêm tên miền
              </button>
            ) : null}
            <button type="button" onClick={() => void list.refetch()} disabled={list.isFetching} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
              <RefreshCw className={cn("h-4 w-4", list.isFetching && "motion-safe:animate-spin")} aria-hidden="true" />
              Làm mới
            </button>
          </>
        }
      />

      <Notice tone="muted">
        Chưa chứng minh sở hữu DNS thì chưa trỏ cửa hàng. Một tên miền không gắn hai cửa hàng (trùng trả 422). Lỗi SSL giữ đường truy cập cũ.
      </Notice>

      <Panel title="Bộ lọc tên miền">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <label htmlFor="domain-search" className={SA_LABEL}>Tìm kiếm</label>
            <input
              id="domain-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tên miền hoặc cửa hàng…"
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
          </div>
          <div>
            <label htmlFor="domain-type" className={SA_LABEL}>Loại</label>
            <select
              id="domain-type"
              value={kindFilter}
              onChange={(event) => setKindFilter(event.target.value)}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="">Tất cả</option>
              <option value="subdomain">Subdomain</option>
              <option value="custom">Custom domain</option>
            </select>
          </div>
          <div>
            <label htmlFor="domain-status" className={SA_LABEL}>Trạng thái DNS</label>
            <select
              id="domain-status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="">Tất cả</option>
              <option value="verified">Đã xác minh</option>
              <option value="pending">Chờ xác minh</option>
            </select>
          </div>
        </div>
      </Panel>

      <ResourceTable
        label="Danh sách tên miền"
        rows={rows}
        columns={columns}
        rowKey={(domain) => domain.id}
        loading={list.isLoading}
        error={list.isError ? list.error : null}
        isFetching={list.isFetching}
        onRetry={() => void list.refetch()}
        itemLabel="tên miền"
        emptyMessage="Chưa có tên miền nào."
        minWidth={980}
      />

      {addOpen ? (
        <AddDomainDialog
          tenants={tenantsQuery.rows}
          onClose={() => setAddOpen(false)}
          onDone={() => {
            setAddOpen(false);
            void list.refetch();
          }}
        />
      ) : null}

      {actionTarget ? (
        <DomainActionDialog
          key={`${actionTarget.kind}-${actionTarget.domain.id}`}
          action={actionTarget}
          onClose={() => setActionTarget(null)}
          onDone={() => {
            setActionTarget(null);
            void list.refetch();
          }}
        />
      ) : null}
    </div>
  );
}
