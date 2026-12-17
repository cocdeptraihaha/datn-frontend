"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowUpRight, LifeBuoy, Plus, RefreshCw, Square } from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
  useSuperAdminList,
} from "@/lib/superadmin/api";
import { PERMISSIONS, superadminEndpoint } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
  ConfirmDialog,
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

type SupportSession = {
  id: string | number;
  platform_user_id?: string | number | null;
  tenant_id?: string | null;
  reason?: string | null;
  read_only?: boolean | null;
  expires_at?: string | null;
  ended_at?: string | null;
  revoked_at?: string | null;
  actions_count?: number | null;
  active?: boolean | null;
  created_at?: string | null;
};

type TenantOption = {
  id: string;
  store_name?: string | null;
  data?: { store_name?: string | null } | null;
  domains?: Array<{ domain?: string | null }> | null;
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

const isActive = (session: SupportSession): boolean =>
  typeof session.active === "boolean" ? session.active : !session.ended_at && !session.revoked_at;

const workspaceHref = (sessionId: string | number) =>
  `/superadmin/support-access/${encodeURIComponent(String(sessionId))}`;

function SupportAccessContent({ initialTenantId }: { initialTenantId: string }) {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.supportAccessView);
  const canManage = access.can(PERMISSIONS.supportAccessManage);

  const [statusFilter, setStatusFilter] = useState("");

  const list = useSuperAdminList<SupportSession>("support-access", undefined, canView);
  const tenantsQuery = useSuperAdminList<TenantOption>("tenants", { per_page: 100 }, canView);

  const tenantNames = useMemo(() => {
    const map = new Map<string, string>();
    for (const tenant of tenantsQuery.rows) {
      map.set(
        tenant.id,
        tenant.store_name?.trim() || tenant.data?.store_name?.trim() || tenant.domains?.[0]?.domain || tenant.id,
      );
    }
    return map;
  }, [tenantsQuery.rows]);

  const rows = useMemo(
    () =>
      list.rows.filter((session) => {
        if (statusFilter === "active") return isActive(session);
        if (statusFilter === "ended") return !isActive(session);
        return true;
      }),
    [list.rows, statusFilter],
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [tenantId, setTenantId] = useState(initialTenantId);
  const [reason, setReason] = useState("");
  const [duration, setDuration] = useState("30");
  const [formErrors, setFormErrors] = useState<{ tenantId?: string; reason?: string; duration?: string }>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [lastStarted, setLastStarted] = useState<SupportSession | null>(null);

  const [endTarget, setEndTarget] = useState<SupportSession | null>(null);
  const [endBusy, setEndBusy] = useState(false);
  const [endError, setEndError] = useState<string | null>(null);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Quản lý nền tảng" title="Truy cập hỗ trợ" />
        <AccessDeniedBlock message="Bạn không có quyền xem truy cập hỗ trợ (support.access)." />
      </div>
    );
  }

  const openCreate = () => {
    setReason("");
    setDuration("30");
    setFormErrors({});
    setApiError(null);
    setModalOpen(true);
  };

  const submitCreate = async () => {
    if (saving) return;
    const errors: { tenantId?: string; reason?: string; duration?: string } = {};
    if (!tenantId) errors.tenantId = "Vui lòng chọn đúng một cửa hàng.";
    if (!reason.trim()) errors.reason = "Vui lòng nhập lý do truy cập hỗ trợ.";
    const minutes = Number(duration);
    if (!Number.isFinite(minutes) || minutes < 1 || minutes > 240) {
      errors.duration = "Thời hạn từ 1 đến 240 phút.";
    }
    setFormErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSaving(true);
    setApiError(null);
    try {
      const response = await api.post(superadminEndpoint("support-access"), {
        tenant_id: tenantId,
        reason: reason.trim(),
        duration_minutes: minutes,
        read_only: true,
      });
      const created =
        (response.data as { data?: SupportSession } | undefined)?.data ?? null;
      setLastStarted(created);
      toast.success("Đã bắt đầu phiên truy cập hỗ trợ chỉ đọc.");
      setModalOpen(false);
      void list.refetch();
    } catch (error: unknown) {
      const fieldErrors = getApiFieldErrors(error);
      setFormErrors({
        tenantId: firstFieldError(fieldErrors, "tenant_id"),
        reason: firstFieldError(fieldErrors, "reason"),
        duration: firstFieldError(fieldErrors, "duration_minutes"),
      });
      const message = describeMutationError(error, "Bắt đầu truy cập hỗ trợ thất bại.");
      setApiError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const confirmEnd = async () => {
    if (!endTarget || endBusy) return;
    setEndBusy(true);
    setEndError(null);
    try {
      await api.post(`${superadminEndpoint("support-access", endTarget.id)}/end`);
      toast.success("Đã kết thúc phiên truy cập hỗ trợ.");
      setEndTarget(null);
      void list.refetch();
    } catch (error: unknown) {
      const message = describeMutationError(error, "Kết thúc phiên hỗ trợ thất bại.");
      setEndError(message);
      toast.error(message);
    } finally {
      setEndBusy(false);
    }
  };

  const columns: ResourceColumn<SupportSession>[] = [
    {
      key: "tenant",
      header: "Cửa hàng",
      render: (session) => {
        const id = session.tenant_id || "";
        const name = tenantNames.get(id) || id || "—";
        return id ? (
          <Link
            href={`/superadmin/tenants/${encodeURIComponent(id)}`}
            className={cn("font-semibold text-[var(--sa-accent)] hover:underline", SA_FOCUS)}
          >
            {name}
          </Link>
        ) : (
          <span className="font-semibold">—</span>
        );
      },
    },
    {
      key: "mode",
      header: "Chế độ",
      render: (session) => (
        <StatusBadge
          status={session.read_only === false ? "pending" : "active"}
          label={session.read_only === false ? "Đọc/ghi" : "Chỉ đọc"}
        />
      ),
    },
    {
      key: "reason",
      header: "Lý do",
      render: (session) => (
        <span className={cn("block max-w-[280px] text-xs", SA_MUTED)}>{session.reason?.trim() || "—"}</span>
      ),
    },
    {
      key: "actor",
      header: "Người thực hiện",
      render: (session) => (
        <div className="text-xs">
          <p className="font-mono">#{session.platform_user_id ?? "—"}</p>
          <p className={cn("mt-0.5", SA_MUTED)}>Thao tác: {session.actions_count ?? 0}</p>
        </div>
      ),
    },
    {
      key: "time",
      header: "Bắt đầu / hết hạn",
      render: (session) => (
        <div className={cn("text-xs", SA_MUTED)}>
          <p>Bắt đầu: {dateTime(session.created_at)}</p>
          <p>Hết hạn: {dateTime(session.expires_at)}</p>
          {session.ended_at ? <p>Kết thúc: {dateTime(session.ended_at)}</p> : null}
          {session.revoked_at ? <p>Thu hồi: {dateTime(session.revoked_at)}</p> : null}
        </div>
      ),
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (session) => (
        <StatusBadge
          status={isActive(session) ? "active" : "closed"}
          label={isActive(session) ? "Đang hoạt động" : "Đã kết thúc"}
        />
      ),
    },
  ];
  if (canManage) {
    columns.push({
      key: "actions",
      header: "Thao tác",
      headerClassName: "text-right",
      className: "text-right",
      render: (session) =>
        isActive(session) ? (
          <div className="flex flex-wrap justify-end gap-1.5">
            <Link
              href={workspaceHref(session.id)}
              className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
            >
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" /> Mở không gian hỗ trợ
            </Link>
            <button
              type="button"
              onClick={() => {
                setEndError(null);
                setEndTarget(session);
              }}
              className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
            >
              <Square className="h-3.5 w-3.5" aria-hidden="true" /> Kết thúc
            </button>
          </div>
        ) : (
          <span className={cn("text-xs", SA_MUTED)}>—</span>
        ),
    });
  }

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Quản lý nền tảng"
        title="Không gian hỗ trợ dưới danh nghĩa cửa hàng"
        description="Mặc định chỉ đọc, giới hạn một cửa hàng, có lý do và thời hạn. Không gian hỗ trợ mở ngay trên origin nền tảng; không gửi mã phiên sang Merchant Admin hay origin khác. Hết hạn tự mất truy cập; mọi thao tác ghi audit thật + mã phiên."
        actions={
          <>
            {canManage ? (
              <button type="button" onClick={openCreate} className={cn(SA_BTN, SA_FOCUS)}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Bắt đầu hỗ trợ
              </button>
            ) : null}
            <button type="button" onClick={() => void list.refetch()} disabled={list.isFetching} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
              <RefreshCw className={cn("h-4 w-4", list.isFetching && "motion-safe:animate-spin")} aria-hidden="true" /> Làm mới
            </button>
          </>
        }
      />

      <Notice tone="warning" title="Giới hạn bắt buộc">
        Mặc định chỉ đọc (`read_only=true`); ghi nhân viên/quyền, tài khoản ngân hàng hoặc bí mật luôn bị backend chặn 403. Không gian hỗ trợ chỉ trả dữ liệu phạm vi một cửa hàng (tenant, sản phẩm, đơn hàng mẫu) ngay trên origin nền tảng; không gửi mã phiên hay token chéo origin. Phiên hết hạn/kết thúc mất quyền ngay lập tức.
      </Notice>

      {initialTenantId ? (
        <Notice tone="info">
          Đang chọn sẵn cửa hàng <code className="font-mono">{initialTenantId}</code> từ trang chi tiết. Bấm “Bắt đầu hỗ trợ” để tiếp tục.
        </Notice>
      ) : null}

      {lastStarted ? (
        <Notice
          tone="success"
          title="Phiên hỗ trợ vừa bắt đầu"
          actions={
            <>
              <Link
                href={workspaceHref(lastStarted.id)}
                className={cn(SA_BTN_SECONDARY, SA_FOCUS)}
              >
                <ArrowUpRight className="h-4 w-4" aria-hidden="true" /> Mở không gian hỗ trợ
              </Link>
              <button
                type="button"
                onClick={() => setLastStarted(null)}
                className={cn(SA_BTN_SECONDARY, SA_FOCUS)}
              >
                Đóng thông báo
              </button>
            </>
          }
        >
          Mã phiên #{lastStarted.id} đến cửa hàng {lastStarted.tenant_id || "—"}, hết hạn lúc {dateTime(lastStarted.expires_at)}. Không gian hỗ trợ chỉ đọc nằm trên origin nền tảng; không cần đăng nhập Merchant Admin ở domain gốc.
        </Notice>
      ) : null}

      <Panel title="Bộ lọc phiên hỗ trợ">
        <div className="sm:w-64">
          <label htmlFor="support-access-status" className={SA_LABEL}>Trạng thái</label>
          <select
            id="support-access-status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
          >
            <option value="">Tất cả</option>
            <option value="active">Đang hoạt động</option>
            <option value="ended">Đã kết thúc</option>
          </select>
        </div>
      </Panel>

      <ResourceTable
        label="Danh sách phiên truy cập hỗ trợ"
        rows={rows}
        columns={columns}
        rowKey={(session) => session.id}
        loading={list.isLoading}
        error={list.isError ? list.error : null}
        isFetching={list.isFetching}
        onRetry={() => void list.refetch()}
        itemLabel="phiên"
        emptyMessage="Chưa có phiên truy cập hỗ trợ nào."
        minWidth={1120}
      />

      <p className={cn("flex items-center gap-2 text-xs", SA_MUTED)}>
        <LifeBuoy className="h-3.5 w-3.5" aria-hidden="true" />
        Lịch sử phiên hỗ trợ và thao tác trong phiên nằm tại Nhật ký kiểm toán.
      </p>

      {modalOpen ? (
        <Modal
          title="Bắt đầu truy cập hỗ trợ"
          description="Chỉ chọn một cửa hàng; phiên luôn ở chế độ chỉ đọc theo quyền support.access."
          onClose={() => setModalOpen(false)}
          wide
        >
          <div className="space-y-4">
            <div>
              <label htmlFor="support-tenant" className={SA_LABEL}>Cửa hàng *</label>
              {tenantsQuery.isError ? (
                <div className="mt-2">
                  <ErrorBlock error={tenantsQuery.error} onRetry={() => void tenantsQuery.refetch()} retrying={tenantsQuery.isFetching} />
                </div>
              ) : (
                <select
                  id="support-tenant"
                  value={tenantId}
                  onChange={(event) => {
                    setTenantId(event.target.value);
                    setFormErrors((prev) => ({ ...prev, tenantId: undefined }));
                  }}
                  disabled={tenantsQuery.isLoading}
                  className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
                >
                  <option value="">{tenantsQuery.isLoading ? "Đang tải cửa hàng…" : "-- Chọn cửa hàng --"}</option>
                  {tenantsQuery.rows.map((tenant) => (
                    <option key={tenant.id} value={tenant.id}>
                      {tenant.store_name?.trim() || tenant.data?.store_name?.trim() || tenant.domains?.[0]?.domain || tenant.id}
                    </option>
                  ))}
                </select>
              )}
              {tenantsQuery.rows.length === 0 && !tenantsQuery.isLoading && !tenantsQuery.isError ? (
                <p className={cn("mt-1 text-xs", SA_MUTED)}>Chưa có cửa hàng nào để hỗ trợ.</p>
              ) : null}
              <FieldError id="support-tenant-error" message={formErrors.tenantId} />
            </div>
            <div>
              <label htmlFor="support-reason" className={SA_LABEL}>Lý do *</label>
              <textarea
                id="support-reason"
                value={reason}
                onChange={(event) => {
                  setReason(event.target.value);
                  setFormErrors((prev) => ({ ...prev, reason: undefined }));
                }}
                rows={3}
                className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)}
                placeholder="Ví dụ: hỗ trợ kiểm tra đơn #123 theo yêu cầu merchant"
              />
              <FieldError id="support-reason-error" message={formErrors.reason} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="support-duration" className={SA_LABEL}>Thời hạn</label>
                <select
                  id="support-duration"
                  value={duration}
                  onChange={(event) => setDuration(event.target.value)}
                  className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
                >
                  <option value="15">15 phút</option>
                  <option value="30">30 phút</option>
                  <option value="60">60 phút</option>
                  <option value="120">120 phút</option>
                  <option value="240">240 phút (tối đa)</option>
                </select>
                <FieldError id="support-duration-error" message={formErrors.duration} />
              </div>
              <div>
                <label htmlFor="support-mode" className={SA_LABEL}>Chế độ</label>
                <input id="support-mode" value="Chỉ đọc (mặc định)" disabled readOnly className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} />
              </div>
            </div>
            <p className={cn("text-xs", SA_MUTED)}>
              Không thể đổi quyền, tài khoản ngân hàng hoặc bí mật trong phiên hỗ trợ. Hết hạn phiên sẽ tự mất truy cập.
            </p>
            {apiError ? <Notice tone="danger" role="alert">{apiError}</Notice> : null}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setModalOpen(false)} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>Hủy</button>
              <button type="button" onClick={() => void submitCreate()} disabled={saving} className={cn(SA_BTN, SA_FOCUS)}>
                {saving ? "Đang bắt đầu…" : "Bắt đầu hỗ trợ"}
              </button>
            </div>
          </div>
        </Modal>
      ) : null}

      {endTarget ? (
        <ConfirmDialog
          title="Kết thúc phiên truy cập hỗ trợ"
          description={`Cửa hàng: ${endTarget.tenant_id || "—"}`}
          confirmLabel="Kết thúc phiên"
          tone="danger"
          busy={endBusy}
          error={endError}
          onCancel={() => setEndTarget(null)}
          onConfirm={() => void confirmEnd()}
        >
          <p className={cn("text-sm", SA_MUTED)}>Không gian hỗ trợ của cửa hàng sẽ bị khóa và không truy cập được dữ liệu phạm vi shop ngay lập tức.</p>
        </ConfirmDialog>
      ) : null}
    </div>
  );
}

function SupportAccessFallback() {
  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Quản lý nền tảng" title="Truy cập hỗ trợ" />
      <LoadingBlock label="Đang tải…" />
    </div>
  );
}

function SupportAccessSearchParams() {
  const searchParams = useSearchParams();
  return <SupportAccessContent initialTenantId={searchParams.get("tenant_id")?.trim() || ""} />;
}

export default function SuperAdminSupportAccessPage() {
  return (
    <Suspense fallback={<SupportAccessFallback />}>
      <SupportAccessSearchParams />
    </Suspense>
  );
}
