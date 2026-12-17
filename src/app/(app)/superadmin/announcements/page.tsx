"use client";

import { useMemo, useState } from "react";
import { Megaphone, Plus, RefreshCw } from "lucide-react";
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

type AnnouncementRow = {
  id: string | number;
  title?: string | null;
  body?: string | null;
  audience_type?: string | null;
  audience_ids?: Array<string | number> | null;
  channel?: string | null;
  status?: string | null;
  scheduled_at?: string | null;
  published_at?: string | null;
  revoked_at?: string | null;
  deliveries_count?: number | null;
  created_at?: string | null;
};

type AnnouncementForm = {
  title: string;
  body: string;
  audienceType: string;
  targetIds: string;
  channel: string;
  scheduledAt: string;
};

type AnnouncementAction = "publish" | "revoke";

const EMPTY_FORM: AnnouncementForm = {
  title: "",
  body: "",
  audienceType: "all",
  targetIds: "",
  channel: "in_app",
  scheduledAt: "",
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

const audienceSummary = (row: AnnouncementRow): string => {
  const type = row.audience_type || "all";
  const ids = row.audience_ids;
  if (type === "all") return "Tất cả cửa hàng";
  if (type === "plan") return `Theo gói${ids?.length ? `: ${ids.join(", ")}` : ""}`;
  if (type === "tenants") return `Theo cửa hàng${ids?.length ? `: ${ids.join(", ")}` : ""}`;
  return type;
};

const channelLabel = (channel?: string | null): string =>
  channel === "email_simulated" ? "Email (mô phỏng)" : "Trong ứng dụng (in_app)";

export default function SuperAdminAnnouncementsPage() {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.announcementsView);
  const canManage = access.can(PERMISSIONS.announcementsManage);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");

  const list = useSuperAdminList<AnnouncementRow>("announcements", undefined, canView);
  const rows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return list.rows.filter((row) => {
      if (needle) {
        const haystack = `${row.title || ""} ${row.body || ""}`.toLowerCase();
        if (!haystack.includes(needle)) return false;
      }
      if (statusFilter && (row.status || "draft").toLowerCase() !== statusFilter) return false;
      return true;
    });
  }, [list.rows, search, statusFilter]);

  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState<AnnouncementForm>(EMPTY_FORM);
  const [errors, setErrors] = useState<Partial<Record<keyof AnnouncementForm, string>>>({});
  const [apiError, setApiError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [actionTarget, setActionTarget] = useState<{ kind: AnnouncementAction; row: AnnouncementRow } | null>(null);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Hỗ trợ khách hàng" title="Thông báo" />
        <AccessDeniedBlock message="Bạn không có quyền xem thông báo (announcements.view)." />
      </div>
    );
  }

  const update = <K extends keyof AnnouncementForm>(key: K, value: AnnouncementForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const openCreate = () => {
    setForm(EMPTY_FORM);
    setErrors({});
    setApiError(null);
    setCreateOpen(true);
  };

  const validate = (): boolean => {
    const next: Partial<Record<keyof AnnouncementForm, string>> = {};
    if (!form.title.trim()) next.title = "Vui lòng nhập tiêu đề thông báo.";
    if (!form.body.trim()) next.body = "Vui lòng nhập nội dung thông báo.";
    if (form.audienceType !== "all") {
      const ids = form.targetIds.split(",").map((item) => item.trim()).filter(Boolean);
      if (ids.length === 0) next.targetIds = "Vui lòng nhập danh sách đối tượng nhận.";
      else if (form.audienceType === "plan" && ids.some((id) => !/^\d+$/.test(id))) {
        next.targetIds = "Mã gói dịch vụ phải là số.";
      }
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const submitCreate = async () => {
    if (saving) return;
    if (!validate()) return;
    setSaving(true);
    setApiError(null);
    const ids = form.audienceType === "all" ? undefined : form.targetIds.split(",").map((item) => item.trim()).filter(Boolean);
    try {
      await api.post(superadminEndpoint("announcements"), {
        title: form.title.trim(),
        body: form.body.trim(),
        audience_type: form.audienceType,
        audience_ids: ids,
        channel: form.channel,
        scheduled_at: form.scheduledAt ? new Date(form.scheduledAt).toISOString() : null,
      });
      toast.success(form.scheduledAt ? "Đã tạo thông báo và lên lịch phát." : "Đã lưu thông báo ở trạng thái nháp.");
      setCreateOpen(false);
      void list.refetch();
    } catch (error: unknown) {
      const fieldErrors = getApiFieldErrors(error);
      const mapped: Partial<Record<keyof AnnouncementForm, string>> = {};
      const map: Record<string, keyof AnnouncementForm> = {
        title: "title",
        body: "body",
        audience_type: "audienceType",
        audience_ids: "targetIds",
        channel: "channel",
        scheduled_at: "scheduledAt",
      };
      for (const [apiKey, formKey] of Object.entries(map)) {
        const msg = firstFieldError(fieldErrors, apiKey);
        if (msg && !mapped[formKey]) mapped[formKey] = msg;
      }
      setErrors(mapped);
      const message = describeMutationError(error, "Tạo thông báo thất bại.");
      setApiError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  };

  const confirmAction = async () => {
    if (!actionTarget || actionBusy) return;
    setActionBusy(true);
    setActionError(null);
    try {
      const response = await api.post(`${superadminEndpoint("announcements", actionTarget.row.id)}/${actionTarget.kind}`);
      if (actionTarget.kind === "publish") {
        const data = response.data as { data?: { delivered?: number; skipped?: number } } | undefined;
        const delivered = data?.data?.delivered;
        const skipped = data?.data?.skipped;
        toast.success(
          delivered !== undefined
            ? `Đã phát thông báo (${delivered} giao, bỏ qua ${skipped ?? 0} trùng).`
            : "Đã phát thông báo (chống gửi trùng).",
        );
      } else {
        toast.success("Đã thu hồi thông báo.");
      }
      setActionTarget(null);
      void list.refetch();
    } catch (error: unknown) {
      const fieldErrors = getApiFieldErrors(error);
      const message =
        firstFieldError(fieldErrors, "announcement") ||
        describeMutationError(error, "Thao tác thông báo thất bại.");
      setActionError(message);
      toast.error(message);
    } finally {
      setActionBusy(false);
    }
  };

  const columns: ResourceColumn<AnnouncementRow>[] = [
    {
      key: "title",
      header: "Thông báo",
      render: (row) => (
        <div>
          <p className="font-semibold">{row.title?.trim() || `Thông báo #${row.id}`}</p>
          {row.body ? (
            <p className={cn("mt-0.5 max-w-[360px] truncate text-xs", SA_MUTED)}>{row.body}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "audience",
      header: "Đối tượng",
      render: (row) => <span className="text-xs">{audienceSummary(row)}</span>,
    },
    {
      key: "channel",
      header: "Kênh gửi",
      render: (row) => <span className="text-xs">{channelLabel(row.channel)}</span>,
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (row) => <StatusBadge status={row.status || "draft"} />,
    },
    {
      key: "schedule",
      header: "Lịch phát / đã gửi",
      render: (row) => (
        <div className={cn("text-xs", SA_MUTED)}>
          {row.scheduled_at ? <p>Lên lịch: {dateTime(row.scheduled_at)}</p> : null}
          {row.published_at ? <p>Đã phát: {dateTime(row.published_at)}</p> : null}
          {row.revoked_at ? <p>Thu hồi: {dateTime(row.revoked_at)}</p> : null}
          {!row.scheduled_at && !row.published_at && !row.revoked_at ? <p>{dateTime(row.created_at)}</p> : null}
        </div>
      ),
    },
    {
      key: "deliveries",
      header: "Lượt giao",
      render: (row) => (
        <span className="tabular-nums text-xs">
          {row.deliveries_count === undefined || row.deliveries_count === null
            ? "Chưa có dữ liệu"
            : row.deliveries_count.toLocaleString("vi-VN")}
        </span>
      ),
    },
  ];
  if (canManage) {
    columns.push({
      key: "actions",
      header: "Thao tác",
      headerClassName: "text-right",
      className: "text-right",
      render: (row) => {
        const status = (row.status || "draft").toLowerCase();
        return (
          <div className="flex flex-wrap justify-end gap-1.5">
            {status !== "published" && status !== "revoked" ? (
              <button
                type="button"
                onClick={() => {
                  setActionError(null);
                  setActionTarget({ kind: "publish", row });
                }}
                className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
              >
                Phát ngay
              </button>
            ) : null}
            {status === "scheduled" || status === "published" ? (
              <button
                type="button"
                onClick={() => {
                  setActionError(null);
                  setActionTarget({ kind: "revoke", row });
                }}
                className={cn(SA_BTN_SECONDARY, "min-h-9 px-2.5 text-xs", SA_FOCUS)}
              >
                Thu hồi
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
        eyebrow="Hỗ trợ khách hàng"
        title="Thông báo đến cửa hàng"
        description="Soạn thông báo theo tất cả cửa hàng, nhóm cửa hàng hoặc gói dịch vụ; lên lịch phát và thu hồi. Gửi idempotent theo cặp (thông báo, cửa hàng) để không gửi trùng; kênh hiện dùng in_app/email_simulated."
        actions={
          <>
            {canManage ? (
              <button type="button" onClick={openCreate} className={cn(SA_BTN, SA_FOCUS)}>
                <Plus className="h-4 w-4" aria-hidden="true" /> Tạo thông báo
              </button>
            ) : null}
            <button type="button" onClick={() => void list.refetch()} disabled={list.isFetching} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
              <RefreshCw className={cn("h-4 w-4", list.isFetching && "motion-safe:animate-spin")} aria-hidden="true" /> Làm mới
            </button>
          </>
        }
      />

      <Notice tone="muted">
        Phát thông báo đã phát/lặp sẽ bỏ qua các cặp đã giao (trả số delivered/skipped). Thu hồi giữ lại bản ghi delivery nhưng ngừng hiển thị với merchant. Merchant đọc thông báo đã phát qua `/api/admin/announcements`.
      </Notice>

      <Panel title="Bộ lọc thông báo">
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label htmlFor="announcement-search" className={SA_LABEL}>Tìm kiếm</label>
            <input
              id="announcement-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tiêu đề hoặc nội dung…"
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
          </div>
          <div>
            <label htmlFor="announcement-status" className={SA_LABEL}>Trạng thái</label>
            <select
              id="announcement-status"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="">Tất cả</option>
              <option value="draft">Bản nháp</option>
              <option value="scheduled">Đã lên lịch</option>
              <option value="published">Đã phát</option>
              <option value="revoked">Đã thu hồi</option>
            </select>
          </div>
        </div>
      </Panel>

      <ResourceTable
        label="Danh sách thông báo"
        rows={rows}
        columns={columns}
        rowKey={(row) => row.id}
        loading={list.isLoading}
        error={list.isError ? list.error : null}
        isFetching={list.isFetching}
        onRetry={() => void list.refetch()}
        itemLabel="thông báo"
        emptyMessage="Chưa có thông báo nào."
        minWidth={1000}
      />

      {createOpen ? (
        <Modal title="Tạo thông báo" description="Chọn nhóm nhận theo tất cả cửa hàng, cửa hàng cụ thể hoặc gói dịch vụ." onClose={() => setCreateOpen(false)} wide>
          <div className="space-y-4">
            <div>
              <label htmlFor="announcement-title" className={SA_LABEL}>Tiêu đề *</label>
              <input id="announcement-title" value={form.title} onChange={(event) => update("title", event.target.value)} aria-invalid={errors.title ? true : undefined} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} />
              <FieldError id="announcement-title-error" message={errors.title} />
            </div>
            <div>
              <label htmlFor="announcement-body" className={SA_LABEL}>Nội dung *</label>
              <textarea id="announcement-body" value={form.body} onChange={(event) => update("body", event.target.value)} rows={4} aria-invalid={errors.body ? true : undefined} className={cn(SA_INPUT, "mt-1.5 h-auto py-2", SA_FOCUS)} />
              <FieldError id="announcement-body-error" message={errors.body} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="announcement-audience" className={SA_LABEL}>Nhóm nhận</label>
                <select id="announcement-audience" value={form.audienceType} onChange={(event) => update("audienceType", event.target.value)} className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}>
                  <option value="all">Tất cả cửa hàng</option>
                  <option value="plan">Theo gói dịch vụ</option>
                  <option value="tenants">Theo cửa hàng</option>
                </select>
              </div>
              <div>
                <label htmlFor="announcement-channel" className={SA_LABEL}>Kênh gửi</label>
                <select id="announcement-channel" value={form.channel} onChange={(event) => update("channel", event.target.value)} className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}>
                  <option value="in_app">Trong ứng dụng (in_app)</option>
                  <option value="email_simulated">Email mô phỏng (email_simulated)</option>
                </select>
                <FieldError id="announcement-channel-error" message={errors.channel} />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="announcement-scheduled" className={SA_LABEL}>Lên lịch phát (không bắt buộc)</label>
                <input id="announcement-scheduled" type="datetime-local" value={form.scheduledAt} onChange={(event) => update("scheduledAt", event.target.value)} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} />
                <FieldError id="announcement-scheduled-error" message={errors.scheduledAt} />
              </div>
              {form.audienceType !== "all" ? (
                <div>
                  <label htmlFor="announcement-targets" className={SA_LABEL}>
                    {form.audienceType === "plan" ? "Mã gói (cách nhau dấu phẩy) *" : "Mã cửa hàng (cách nhau dấu phẩy) *"}
                  </label>
                  <input
                    id="announcement-targets"
                    value={form.targetIds}
                    onChange={(event) => update("targetIds", event.target.value)}
                    aria-invalid={errors.targetIds ? true : undefined}
                    className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
                    placeholder={form.audienceType === "plan" ? "1, 2" : "shop-a, shop-b"}
                  />
                  <FieldError id="announcement-targets-error" message={errors.targetIds} />
                </div>
              ) : null}
            </div>
            {apiError ? <Notice tone="danger" role="alert">{apiError}</Notice> : null}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCreateOpen(false)} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>Hủy</button>
              <button type="button" onClick={() => void submitCreate()} disabled={saving} className={cn(SA_BTN, SA_FOCUS)}>
                <Megaphone className="h-4 w-4" aria-hidden="true" />
                {saving ? "Đang lưu…" : form.scheduledAt ? "Lưu và lên lịch" : "Lưu nháp"}
              </button>
            </div>
          </div>
        </Modal>
      ) : null}

      {actionTarget ? (
        <ConfirmDialog
          title={actionTarget.kind === "publish" ? "Phát thông báo" : "Thu hồi thông báo"}
          description={`Thông báo: ${actionTarget.row.title || actionTarget.row.id}`}
          confirmLabel={actionTarget.kind === "publish" ? "Phát ngay" : "Thu hồi"}
          tone={actionTarget.kind === "revoke" ? "danger" : "primary"}
          busy={actionBusy}
          error={actionError}
          onCancel={() => setActionTarget(null)}
          onConfirm={() => void confirmAction()}
        >
          <p className={cn("text-sm", SA_MUTED)}>
            {actionTarget.kind === "publish"
              ? "Thông báo gửi đúng nhóm đối tượng; lượt đã giao trước đó được bỏ qua (không gửi trùng)."
              : "Thông báo đã phát/lên lịch sẽ bị thu hồi; merchant không còn thấy nội dung này."}
          </p>
        </ConfirmDialog>
      ) : null}
    </div>
  );
}
