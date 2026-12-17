"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Globe2, Plus, RefreshCw, Trash2 } from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
  getApiStatus,
  getApiErrorMessage,
  useSuperAdminList,
} from "@/lib/superadmin/api";
import { PERMISSIONS, superadminEndpoint } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
  ConfirmDialog,
  FieldError,
  Modal,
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

type DomainItem = {
  id: string | number;
  tenant_id?: string | null;
  domain?: string | null;
  kind?: string | null;
  status?: string | null;
  verification_token?: string | null;
  ssl_status?: string | null;
  ssl_error?: string | null;
  verified_at?: string | null;
  created_at?: string | null;
  tenant?: { id?: string; name?: string | null; status?: string | null } | null;
};

type TenantOption = { id: string; store_name?: string | null; data?: { store_name?: string | null } | null };

type DomainAction = { kind: "verify" | "check-ssl" | "delete"; domain: DomainItem };

const dateTime = (value?: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("vi-VN", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
};

const kindLabel = (kind?: string | null): string =>
  kind === "custom" ? "Custom domain" : kind === "subdomain" ? "Subdomain" : kind || "—";

export default function SuperAdminDomainsPage() {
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
  const [tenantId, setTenantId] = useState("");
  const [domainValue, setDomainValue] = useState("");
  const [addErrors, setAddErrors] = useState<{ tenantId?: string; domain?: string }>({});
  const [addApiError, setAddApiError] = useState<string | null>(null);
  const [addBusy, setAddBusy] = useState(false);

  const [actionTarget, setActionTarget] = useState<DomainAction | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Quản lý nền tảng" title="Tên miền" />
        <AccessDeniedBlock message="Bạn không có quyền xem tên miền (tenants.view)." />
      </div>
    );
  }

  const openAdd = () => {
    setTenantId("");
    setDomainValue("");
    setAddErrors({});
    setAddApiError(null);
    setAddOpen(true);
  };

  const submitAdd = async () => {
    if (addBusy) return;
    const errors: { tenantId?: string; domain?: string } = {};
    if (!tenantId) errors.tenantId = "Vui lòng chọn cửa hàng.";
    const domain = domainValue.trim().toLowerCase();
    if (!domain) errors.domain = "Vui lòng nhập tên miền.";
    else if (!/^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/.test(domain)) {
      errors.domain = "Tên miền không hợp lệ (ví dụ shop.example.com).";
    }
    setAddErrors(errors);
    if (Object.keys(errors).length > 0) return;
    setAddBusy(true);
    setAddApiError(null);
    try {
      await api.post(`${superadminEndpoint("tenants", tenantId)}/domains`, { domain });
      toast.success("Đã thêm tên miền ở trạng thái chờ xác minh DNS.");
      setAddOpen(false);
      void list.refetch();
    } catch (error: unknown) {
      const fieldErrors = getApiFieldErrors(error);
      setAddErrors({
        tenantId: firstFieldError(fieldErrors, "tenant_id"),
        domain: firstFieldError(fieldErrors, "domain"),
      });
      const message = describeMutationError(error, "Thêm tên miền thất bại.");
      setAddApiError(message);
      toast.error(message);
    } finally {
      setAddBusy(false);
    }
  };

  const confirmAction = async () => {
    if (!actionTarget || actionBusy) return;
    const { kind, domain } = actionTarget;
    setActionBusy(true);
    setActionError(null);
    try {
      if (kind === "delete") {
        await api.delete(superadminEndpoint("domains", domain.id));
        toast.success("Đã xóa tên miền khỏi cửa hàng.");
      } else {
        const response = kind === "verify"
          ? await api.post(`${superadminEndpoint("domains", domain.id)}/verify`)
          : await api.post(`${superadminEndpoint("domains", domain.id)}/check-ssl`);
        if (kind === "verify") {
          const data = (response.data as { message?: string } | undefined)?.message;
          toast.success(data || "Đã kiểm tra xác minh DNS.");
        } else {
          toast.success("Đã kiểm tra chứng chỉ SSL.");
        }
      }
      setActionTarget(null);
      void list.refetch();
    } catch (error: unknown) {
      if (kind === "verify" && getApiStatus(error) === 409) {
        // 409 = DNS chưa khớp; không phải lỗi hệ thống, hiển thị trạng thái pending.
        toast.warning(getApiErrorMessage(error, "DNS chưa khớp bản ghi TXT; tên miền vẫn chờ xác minh."));
        setActionTarget(null);
        void list.refetch();
        return;
      }
      const fieldErrors = getApiFieldErrors(error);
      const message =
        firstFieldError(fieldErrors, "domain") ||
        describeMutationError(error, "Thao tác tên miền thất bại.");
      setActionError(message);
      toast.error(message);
    } finally {
      setActionBusy(false);
    }
  };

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
                onClick={() => {
                  setActionError(null);
                  setActionTarget({ kind: "verify", domain });
                }}
                className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
              >
                {verified ? "Kiểm tra lại DNS" : "Xác minh DNS"}
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => {
                setActionError(null);
                setActionTarget({ kind: "check-ssl", domain });
              }}
              className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
            >
              Kiểm tra SSL
            </button>
            {isCustom ? (
              <button
                type="button"
                onClick={() => {
                  setActionError(null);
                  setActionTarget({ kind: "delete", domain });
                }}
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

  const expectedName = actionTarget?.domain.domain ? `_tenantify-verify.${actionTarget.domain.domain}` : "";

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Quản lý nền tảng"
        title="Tên miền"
        description="Quản lý subdomain, custom domain, xác minh DNS và trạng thái SSL. Custom domain mới tạo ở trạng thái chờ; chỉ được định tuyến sau khi xác minh bản ghi TXT."
        actions={
          <>
            {canManage ? (
              <button type="button" onClick={openAdd} className={cn(SA_BTN, SA_FOCUS)}>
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
        <Modal
          title="Thêm tên miền custom"
          description="Tên miền custom cần xác minh bản ghi TXT _tenantify-verify.<domain> trước khi được thêm vào bảng định tuyến."
          onClose={() => setAddOpen(false)}
        >
          <div className="space-y-4">
            <div>
              <label htmlFor="domain-tenant" className={SA_LABEL}>Cửa hàng *</label>
              <select
                id="domain-tenant"
                value={tenantId}
                onChange={(event) => setTenantId(event.target.value)}
                className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
              >
                <option value="">-- Chọn cửa hàng --</option>
                {tenantsQuery.rows.map((tenant) => (
                  <option key={tenant.id} value={tenant.id}>
                    {tenant.store_name?.trim() || tenant.data?.store_name?.trim() || tenant.id}
                  </option>
                ))}
              </select>
              <FieldError id="domain-tenant-error" message={addErrors.tenantId} />
            </div>
            <div>
              <label htmlFor="domain-name" className={SA_LABEL}>Tên miền *</label>
              <input
                id="domain-name"
                value={domainValue}
                onChange={(event) => setDomainValue(event.target.value)}
                placeholder="shop.example.com"
                className={cn(SA_INPUT, "mt-1.5 font-mono", SA_FOCUS)}
              />
              <FieldError id="domain-name-error" message={addErrors.domain} />
            </div>
            {addApiError ? (
              <div role="alert" className="rounded-lg border border-[color:var(--sa-danger)] p-3 text-sm text-[var(--sa-danger)]">
                {addApiError}
              </div>
            ) : null}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setAddOpen(false)} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
                Hủy
              </button>
              <button type="button" onClick={() => void submitAdd()} disabled={addBusy} className={cn(SA_BTN, SA_FOCUS)}>
                <Globe2 className="h-4 w-4" aria-hidden="true" />
                {addBusy ? "Đang thêm…" : "Thêm tên miền"}
              </button>
            </div>
          </div>
        </Modal>
      ) : null}

      {actionTarget ? (
        <ConfirmDialog
          title={
            actionTarget.kind === "verify"
              ? "Xác minh DNS"
              : actionTarget.kind === "check-ssl"
                ? "Kiểm tra chứng chỉ SSL"
                : "Xóa tên miền"
          }
          description={`Tên miền: ${actionTarget.domain.domain || actionTarget.domain.id}`}
          confirmLabel={
            actionTarget.kind === "verify" ? "Xác minh" : actionTarget.kind === "check-ssl" ? "Kiểm tra SSL" : "Xóa tên miền"
          }
          tone={actionTarget.kind === "delete" ? "danger" : "primary"}
          busy={actionBusy}
          error={actionError}
          onCancel={() => setActionTarget(null)}
          onConfirm={() => void confirmAction()}
        >
          {actionTarget.kind === "verify" ? (
            <div className="space-y-2 text-sm">
              <p className={cn(SA_MUTED)}>
                Backend tra bản ghi TXT của tên miền; chỉ khi khớp token mới thêm vào bảng định tuyến.
              </p>
              <p className="break-all rounded-lg bg-[var(--sa-panel-raised)] p-3 font-mono text-xs">
                {expectedName} = {actionTarget.domain.verification_token || "—"}
              </p>
            </div>
          ) : actionTarget.kind === "check-ssl" ? (
            <p className={cn("text-sm", SA_MUTED)}>
              Kiểm tra chứng chỉ SSL hiện tại của tên miền. Lỗi SSL không xóa đường truy cập cũ.
            </p>
          ) : (
            <p className={cn("text-sm", SA_MUTED)}>
              Xóa tên miền custom khỏi cửa hàng và bảng định tuyến. Không thể xóa subdomain mặc định.
            </p>
          )}
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
