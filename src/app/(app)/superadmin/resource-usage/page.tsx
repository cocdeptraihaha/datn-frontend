"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Gauge, RefreshCw } from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
  isApiUnavailable,
  useSuperAdminSingleton,
} from "@/lib/superadmin/api";
import { PERMISSIONS, superadminEndpoint } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
  ApiUnavailableBlock,
  ErrorBlock,
  FieldError,
  LoadingBlock,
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

type ResourceReport = {
  usage?: Record<string, number | null>;
  limits?: Record<string, number | null>;
  exceeded?: string[];
};

type ResourceRow = {
  tenant?: { id?: string; name?: string | null; status?: string | null } | null;
  report?: ResourceReport | null;
};

type ResourcesPayload = {
  generated_at?: string | null;
  tenants?: ResourceRow[] | null;
};

type LimitForm = {
  maxProducts: string;
  maxStaff: string;
  maxStorageMb: string;
  maxDomains: string;
  reason: string;
};

const RESOURCES: ReadonlyArray<{ key: string; label: string; unit: string }> = [
  { key: "products", label: "Sản phẩm", unit: "" },
  { key: "staff", label: "Nhân viên", unit: "" },
  { key: "storage_mb", label: "Storage", unit: " MB" },
  { key: "database_mb", label: "Database", unit: " MB" },
  { key: "domains", label: "Tên miền", unit: "" },
];

const readUsage = (row: ResourceRow, key: string): number | null => {
  const value = row.report?.usage?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
};

const readLimit = (row: ResourceRow, key: string): number | null => {
  const value = row.report?.limits?.[key];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
};

const formatUsage = (used: number | null, limit: number | null, unit = ""): string => {
  if (used === null && limit === null) return "Chưa có dữ liệu";
  const left = used === null ? "?" : used.toLocaleString("vi-VN");
  const right = limit === null ? "không giới hạn" : limit.toLocaleString("vi-VN");
  return `${left} / ${right}${unit}`;
};

const rowStatus = (row: ResourceRow): { status: "ok" | "near" | "over"; label: string } => {
  if ((row.report?.exceeded ?? []).length > 0) return { status: "over", label: "Vượt hạn mức" };
  let near = false;
  for (const resource of RESOURCES) {
    const used = readUsage(row, resource.key);
    const limit = readLimit(row, resource.key);
    if (used === null || limit === null) continue;
    if (used > limit) return { status: "over", label: "Vượt hạn mức" };
    if (limit > 0 && used / limit >= 0.8) near = true;
  }
  return near ? { status: "near", label: "Gần ngưỡng" } : { status: "ok", label: "Trong ngưỡng" };
};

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

export default function SuperAdminResourceUsagePage() {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.resourceUsageView);
  const canManage = access.can(PERMISSIONS.resourceUsageManage);

  const query = useSuperAdminSingleton<ResourcesPayload>("resources", undefined, canView);
  const tenantsData = query.data?.tenants;

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const rows = useMemo(() => {
    const allRows = tenantsData ?? [];
    const needle = search.trim().toLowerCase();
    return allRows.filter((row) => {
      const id = String(row.tenant?.id ?? "");
      const name = row.tenant?.name || "";
      if (needle && !`${id} ${name}`.toLowerCase().includes(needle)) return false;
      if (statusFilter === "over" && rowStatus(row).status !== "over") return false;
      if (statusFilter === "near" && rowStatus(row).status !== "near") return false;
      if (statusFilter === "ok" && rowStatus(row).status !== "ok") return false;
      return true;
    });
  }, [tenantsData, search, statusFilter]);

  const [editTarget, setEditTarget] = useState<ResourceRow | null>(null);
  const [form, setForm] = useState<LimitForm>({ maxProducts: "", maxStaff: "", maxStorageMb: "", maxDomains: "", reason: "" });
  const [errors, setErrors] = useState<Partial<Record<keyof LimitForm, string>>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Quản trị hệ thống" title="Tài nguyên & hạn mức" />
        <AccessDeniedBlock message="Bạn không có quyền xem tài nguyên (operations.view)." />
      </div>
    );
  }

  const openEdit = (row: ResourceRow) => {
    setEditTarget(row);
    setForm({
      maxProducts: readLimit(row, "products")?.toString() ?? "",
      maxStaff: readLimit(row, "staff")?.toString() ?? "",
      maxStorageMb: readLimit(row, "storage_mb")?.toString() ?? "",
      maxDomains: readLimit(row, "domains")?.toString() ?? "",
      reason: "",
    });
    setErrors({});
    setApiError(null);
  };

  const update = <K extends keyof LimitForm>(key: K, value: LimitForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof LimitForm, string>> = {};
    let hasValue = false;
    (["maxProducts", "maxStaff", "maxStorageMb", "maxDomains"] as const).forEach((field) => {
      const raw = form[field].trim();
      if (!raw) return;
      hasValue = true;
      const value = Number(raw);
      if (!Number.isInteger(value) || value < 0) next[field] = "Hạn mức phải là số nguyên không âm.";
    });
    if (!hasValue) {
      next.maxProducts = "Nhập ít nhất một hạn mức muốn ghi đè (để trống = giữ nguyên).";
    }
    if (!form.reason.trim()) next.reason = "Vui lòng nhập lý do điều chỉnh ngoại lệ.";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const parseLimit = (raw: string): number | undefined => {
    const trimmed = raw.trim();
    return trimmed ? Number(trimmed) : undefined;
  };

  const submit = async () => {
    if (!editTarget || saving) return;
    if (!validate()) return;
    const tenantId = String(editTarget.tenant?.id ?? "");
    if (!tenantId) {
      setApiError("Không xác định được mã cửa hàng.");
      return;
    }
    setSaving(true);
    setApiError(null);
    const limits: Record<string, number> = {};
    const maxProducts = parseLimit(form.maxProducts);
    const maxStaff = parseLimit(form.maxStaff);
    const maxStorageMb = parseLimit(form.maxStorageMb);
    const maxDomains = parseLimit(form.maxDomains);
    if (maxProducts !== undefined) limits.max_products = maxProducts;
    if (maxStaff !== undefined) limits.max_staff = maxStaff;
    if (maxStorageMb !== undefined) limits.max_storage_mb = maxStorageMb;
    if (maxDomains !== undefined) limits.max_domains = maxDomains;
    try {
      await api.put(`${superadminEndpoint("tenants", tenantId)}/limits`, {
        limits,
        reason: form.reason.trim(),
      });
      toast.success("Đã cập nhật ngoại lệ hạn mức cho cửa hàng.");
      setEditTarget(null);
      void query.refetch();
    } catch (error: unknown) {
      const fieldErrors = getApiFieldErrors(error);
      const mapping: Array<[string[], keyof LimitForm]> = [
        [["limits.max_products", "limits.products", "max_products", "products"], "maxProducts"],
        [["limits.max_staff", "limits.staff", "max_staff", "staff"], "maxStaff"],
        [["limits.max_storage_mb", "limits.storage_mb", "max_storage_mb", "storage_mb"], "maxStorageMb"],
        [["limits.max_domains", "limits.domains", "max_domains", "domains"], "maxDomains"],
      ];
      const mapped: Partial<Record<keyof LimitForm, string>> = {};
      for (const [keys, formKey] of mapping) {
        for (const key of keys) {
          const message = firstFieldError(fieldErrors, key);
          if (message) {
            mapped[formKey] = message;
            break;
          }
        }
      }
      const reasonErr = firstFieldError(fieldErrors, "reason");
      if (reasonErr) mapped.reason = reasonErr;
      setErrors(mapped);
      const message = describeMutationError(error, "Cập nhật hạn mức thất bại.");
      setApiError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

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
    ...RESOURCES.map((resource) => ({
      key: resource.key,
      header: resource.label,
      render: (row: ResourceRow) => (
        <span className="tabular-nums text-xs">
          {formatUsage(readUsage(row, resource.key), readLimit(row, resource.key), resource.unit)}
        </span>
      ),
    })),
    {
      key: "status",
      header: "Trạng thái",
      render: (row) => {
        const status = rowStatus(row);
        return (
          <StatusBadge
            status={status.status === "ok" ? "active" : status.status === "near" ? "pending" : "failed"}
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
        <button type="button" onClick={() => openEdit(row)} className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}>
          <Gauge className="h-3.5 w-3.5" aria-hidden="true" /> Hạn mức
        </button>
      ),
    });
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Quản trị hệ thống"
        title="Tài nguyên & hạn mức theo gói"
        description="Theo dõi sản phẩm, nhân viên, storage, database và tên miền theo cửa hàng; điều chỉnh ngoại lệ hạn mức. Hạ gói không xóa dữ liệu; ghi vượt hạn mức bị API chặn 422."
        actions={
          <button type="button" onClick={() => void query.refetch()} disabled={query.isFetching} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
            <RefreshCw className={cn("h-4 w-4", query.isFetching && "motion-safe:animate-spin")} aria-hidden="true" /> Làm mới
          </button>
        }
      />

      <Notice tone="muted">
        Hạn mức hiệu lực = gói của đăng ký hiện tại, ghi đè bởi ngoại lệ theo cửa hàng. Kiểm tra dưới ngưỡng, đúng ngưỡng và suất cuối được backend khóa giao dịch để tránh hai yêu cầu đồng thời cùng vượt.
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
              placeholder="Tên hoặc mã cửa hàng…"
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
              <option value="near">Gần ngưỡng (≥80%)</option>
              <option value="ok">Trong ngưỡng</option>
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
        <Modal
          title="Điều chỉnh ngoại lệ hạn mức"
          description={`Cửa hàng: ${editTarget.tenant?.name || editTarget.tenant?.id || "—"}. Để trống một trường để giữ nguyên hạn mức hiện tại.`}
          onClose={() => setEditTarget(null)}
          wide
        >
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label htmlFor="limit-products" className={SA_LABEL}>Max sản phẩm</label>
                <input id="limit-products" type="number" min="0" value={form.maxProducts} onChange={(event) => update("maxProducts", event.target.value)} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} />
                <FieldError id="limit-products-error" message={errors.maxProducts} />
              </div>
              <div>
                <label htmlFor="limit-staff" className={SA_LABEL}>Max nhân viên</label>
                <input id="limit-staff" type="number" min="0" value={form.maxStaff} onChange={(event) => update("maxStaff", event.target.value)} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} />
                <FieldError id="limit-staff-error" message={errors.maxStaff} />
              </div>
              <div>
                <label htmlFor="limit-storage" className={SA_LABEL}>Max storage (MB)</label>
                <input id="limit-storage" type="number" min="0" value={form.maxStorageMb} onChange={(event) => update("maxStorageMb", event.target.value)} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} />
                <FieldError id="limit-storage-error" message={errors.maxStorageMb} />
              </div>
              <div>
                <label htmlFor="limit-domains" className={SA_LABEL}>Max tên miền</label>
                <input id="limit-domains" type="number" min="0" value={form.maxDomains} onChange={(event) => update("maxDomains", event.target.value)} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} />
                <FieldError id="limit-domains-error" message={errors.maxDomains} />
              </div>
            </div>
            <div>
              <label htmlFor="limit-reason" className={SA_LABEL}>Lý do ngoại lệ *</label>
              <textarea id="limit-reason" value={form.reason} onChange={(event) => update("reason", event.target.value)} rows={2} className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)} />
              <FieldError id="limit-reason-error" message={errors.reason} />
            </div>
            {apiError ? <Notice tone="danger" role="alert">{apiError}</Notice> : null}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditTarget(null)} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>Hủy</button>
              <button type="button" onClick={() => void submit()} disabled={saving} className={cn(SA_BTN, SA_FOCUS)}>
                {saving ? "Đang lưu…" : "Lưu hạn mức"}
              </button>
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
