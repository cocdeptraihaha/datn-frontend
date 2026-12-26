"use client";

import OrderNumberLink from "@/components/admin/OrderNumberLink";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { ModalOverlay } from "@/components/ui/ModalOverlay";
import api from "@/lib/api";
import { unwrapData, unwrapList } from "@/lib/apiEnvelope";
import { formatMoney } from "@/lib/format";

export type ReconciliationStatus = "open" | "resolved" | "dismissed";

export type ReconciliationAssignee = {
  id: number;
  name?: string | null;
  email?: string | null;
};

export type ReconciliationHistoryEntry = {
  id?: number | string;
  action?: string | null;
  event?: string | null;
  type?: string | null;
  from_status?: string | null;
  to_status?: string | null;
  status?: string | null;
  actor_id?: number | null;
  assignee_id?: number | null;
  assignee_name?: string | null;
  assignee?: { id?: number; name?: string | null } | string | null;
  from_assignee_id?: number | null;
  to_assignee_id?: number | null;
  from_assignee?: { id?: number; name?: string | null } | string | null;
  to_assignee?: { id?: number; name?: string | null } | string | null;
  actor?: { id?: number; name?: string | null } | string | null;
  actor_name?: string | null;
  reason?: string | null;
  note?: string | null;
  created_at?: string | null;
};

export type StaffMemberRow = {
  id?: number | string;
  user_id?: number | string | null;
  user?: { id?: number | string; name?: string | null; email?: string | null } | null;
};

export type ReconciliationDetail = {
  id: number;
  order_id?: number | null;
  order_number?: string | null;
  source?: string | null;
  issue?: string | null;
  transaction_id?: string | null;
  transfer_code?: string | null;
  expected_dong?: number | null;
  received_dong?: number | null;
  account_matches_shop?: boolean | null;
  received_account_last4?: string | null;
  status?: string | null;
  assignee_id?: number | null;
  assignee?: ReconciliationAssignee | null;
  reason?: string | null;
  resolved_at?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  history?: ReconciliationHistoryEntry[] | null;
  events?: ReconciliationHistoryEntry[] | null;
  audits?: ReconciliationHistoryEntry[] | null;
  assignees?: ReconciliationAssignee[] | null;
  assignable_users?: ReconciliationAssignee[] | null;
  staff?: ReconciliationAssignee[] | null;
};

export type ReconciliationUpdateBody = {
  assignee_id: number | null;
  status: ReconciliationStatus;
  reason: string;
};

const STATUS_LABEL: Record<string, string> = {
  open: "Đang mở",
  resolved: "Đã xử lý",
  dismissed: "Đã bỏ qua",
};

const ACTION_LABEL: Record<string, string> = {
  created: "Tạo ngoại lệ",
  assign: "Phân công",
  assigned: "Phân công",
  unassigned: "Bỏ phân công",
  updated: "Cập nhật",
  status_changed: "Đổi trạng thái",
  resolved: "Đánh dấu đã xử lý",
  dismissed: "Đánh dấu bỏ qua",
  reopened: "Mở lại",
  note: "Ghi chú",
};

const ISSUE_LABEL: Record<string, string> = {
  duplicate: "Giao dịch trùng",
  late: "Thanh toán muộn",
  underpaid: "Thiếu tiền",
  overpaid: "Thừa tiền",
  unmatched_reference: "Sai mã/tài khoản",
  order_not_pending: "Đơn không còn chờ thanh toán",
};

const personName = (
  value: { id?: number; name?: string | null; email?: string | null } | string | null | undefined,
): string | null => {
  if (!value) return null;
  if (typeof value === "string") return value;
  return value.name?.trim() || value.email?.trim() || (value.id ? `#${value.id}` : null);
};

const historyTitle = (entry: ReconciliationHistoryEntry): string => {
  const key = String(entry.action ?? entry.event ?? entry.type ?? "").toLowerCase();
  if (key && ACTION_LABEL[key]) return ACTION_LABEL[key];
  if (entry.to_status && entry.to_status !== entry.from_status) {
    return `Chuyển trạng thái sang ${STATUS_LABEL[entry.to_status] ?? entry.to_status}`;
  }
  return key || "Cập nhật";
};

const historyDetailLines = (entry: ReconciliationHistoryEntry): string[] => {
  const lines: string[] = [];
  if (entry.from_status || entry.to_status) {
    const from = entry.from_status ? STATUS_LABEL[entry.from_status] ?? entry.from_status : null;
    const to = entry.to_status ? STATUS_LABEL[entry.to_status] ?? entry.to_status : null;
    if (to) lines.push(from && from !== to ? `${from} → ${to}` : to);
  } else if (entry.status && STATUS_LABEL[entry.status]) {
    lines.push(STATUS_LABEL[entry.status]);
  }
  const fromAssignee = personName(entry.from_assignee) ?? (entry.from_assignee_id ? `#${entry.from_assignee_id}` : null);
  const toAssignee =
    personName(entry.to_assignee) ??
    personName(entry.assignee) ??
    entry.assignee_name ??
    (entry.to_assignee_id ? `#${entry.to_assignee_id}` : entry.assignee_id ? `#${entry.assignee_id}` : null);
  if (toAssignee && toAssignee !== fromAssignee) lines.push(`Phụ trách: ${toAssignee}`);
  else if (!toAssignee && fromAssignee) lines.push("Bỏ phân công");
  const reason = entry.reason ?? entry.note;
  if (reason) lines.push(reason);
  return lines;
};

const errorMessage = (error: unknown, fallback: string): string => {
  const response = (error as { response?: { data?: { message?: string; errors?: Record<string, string[] | string> } } } | null)
    ?.response?.data;
  if (typeof response?.message === "string" && response.message.trim()) return response.message;
  if (response?.errors) {
    for (const value of Object.values(response.errors)) {
      const first = Array.isArray(value) ? value[0] : value;
      if (typeof first === "string" && first.trim()) return first;
    }
  }
  return fallback;
};

function ReconciliationUpdateForm({
  reconciliationId,
  headers,
  initialStatus,
  initialAssigneeId,
  initialReason,
  assigneeOptions,
  onSaveStart,
  onSaved,
  onError,
}: {
  reconciliationId: number;
  headers: Record<string, string>;
  initialStatus: ReconciliationStatus;
  initialAssigneeId: number | null;
  initialReason: string;
  assigneeOptions: ReconciliationAssignee[];
  onSaveStart: () => void;
  onSaved: (updated: ReconciliationDetail | null) => Promise<void>;
  onError: (message: string) => void;
}) {
  const [status, setStatus] = useState<ReconciliationStatus>(initialStatus);
  const [assigneeId, setAssigneeId] = useState<string>(
    initialAssigneeId !== null ? String(initialAssigneeId) : "",
  );
  const [reason, setReason] = useState(initialReason);
  const [formError, setFormError] = useState<string | null>(null);

  const mutation = useMutation({
    mutationFn: async (body: ReconciliationUpdateBody) => {
      const payload = await api.patch(`/admin/payment-reconciliations/${reconciliationId}`, body, { headers });
      return unwrapData<ReconciliationDetail | null>(payload.data) ?? null;
    },
    onSuccess: async (updated) => {
      setFormError(null);
      onSaveStart();
      await onSaved(updated);
    },
    onError: (error) => {
      setFormError(errorMessage(error, "Không thể cập nhật đối soát. Vui lòng thử lại."));
      onError(errorMessage(error, "Không thể cập nhật đối soát. Vui lòng thử lại."));
    },
  });

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    onSaveStart();
    const trimmedReason = reason.trim();
    if (status !== "open" && !trimmedReason) {
      const message = "Vui lòng nhập lý do khi đóng hoặc bỏ qua ngoại lệ.";
      setFormError(message);
      onError(message);
      return;
    }
    const parsedAssignee = assigneeId ? Number(assigneeId) : null;
    if (parsedAssignee !== null && (!Number.isInteger(parsedAssignee) || parsedAssignee <= 0)) {
      const message = "Người phụ trách không hợp lệ.";
      setFormError(message);
      onError(message);
      return;
    }
    mutation.mutate({
      assignee_id: parsedAssignee,
      status,
      reason: trimmedReason,
    });
  };

  return (
    <form onSubmit={submit} className="mt-2 space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="reconciliation-status" className="block text-xs font-semibold text-[var(--app-card-foreground)]">
            Trạng thái
          </label>
          <select
            id="reconciliation-status"
            value={status}
            onChange={(event) => setStatus(event.target.value as ReconciliationStatus)}
            className="mt-1 w-full rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)]"
          >
            <option value="open">Đang mở</option>
            <option value="resolved">Đã xử lý</option>
            <option value="dismissed">Đã bỏ qua</option>
          </select>
        </div>
        <div>
          <label htmlFor="reconciliation-assignee" className="block text-xs font-semibold text-[var(--app-card-foreground)]">
            Người phụ trách
          </label>
          {assigneeOptions.length > 0 ? (
            <select
              id="reconciliation-assignee"
              value={assigneeId}
              onChange={(event) => setAssigneeId(event.target.value)}
              className="mt-1 w-full rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)]"
            >
              <option value="">Không phân công</option>
              {assigneeOptions.map((person) => (
                <option key={person.id} value={String(person.id)}>
                  {personName(person) ?? `#${person.id}`}
                </option>
              ))}
            </select>
          ) : (
            <input
              id="reconciliation-assignee"
              type="number"
              min={1}
              inputMode="numeric"
              value={assigneeId}
              onChange={(event) => setAssigneeId(event.target.value)}
              placeholder="ID thành viên (để trống nếu bỏ phân công)"
              className="mt-1 w-full rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)]"
            />
          )}
        </div>
      </div>
      <div>
        <label htmlFor="reconciliation-reason" className="block text-xs font-semibold text-[var(--app-card-foreground)]">
          Lý do xử lý
        </label>
        <textarea
          id="reconciliation-reason"
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          rows={3}
          placeholder="Mô tả cách xử lý hoặc lý do đóng ngoại lệ…"
          className="mt-1 w-full rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)]"
        />
      </div>
      {formError ? (
        <p role="alert" className="text-sm text-[var(--app-danger)]">{formError}</p>
      ) : null}
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={mutation.isPending}
          className="rounded-lg bg-[var(--app-primary)] px-4 py-2 text-sm font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
        >
          {mutation.isPending ? "Đang lưu…" : "Lưu cập nhật"}
        </button>
      </div>
    </form>
  );
}

export default function ReconciliationDetailDialog({
  reconciliationId,
  tenantId,
  canUpdate,
  canWrite,
  canManageStaff,
  onClose,
  onUpdated,
}: {
  reconciliationId: number;
  tenantId: string;
  canUpdate: boolean;
  canWrite: boolean;
  canManageStaff: boolean;
  onClose: () => void;
  onUpdated: () => void;
}) {
  const queryClient = useQueryClient();
  const headers = useMemo(() => ({ "X-Tenant-Id": tenantId }), [tenantId]);

  const query = useQuery({
    queryKey: ["admin", "payment-reconciliations", tenantId, "detail", reconciliationId],
    queryFn: async ({ signal }) =>
      unwrapData<ReconciliationDetail | null>(
        (await api.get(`/admin/payment-reconciliations/${reconciliationId}`, { headers, signal })).data,
      ) ?? null,
    enabled: Number.isInteger(reconciliationId),
    retry: false,
  });

  const staffQuery = useQuery({
    queryKey: ["admin", "staff", tenantId],
    queryFn: async ({ signal }) =>
      unwrapList<StaffMemberRow>((await api.get("/admin/staff", { headers, signal })).data),
    enabled: canManageStaff && canUpdate,
    retry: false,
  });

  const detail = query.data ?? null;
  const history = detail?.history ?? detail?.audits ?? detail?.events ?? [];

  const staffOptions = useMemo<ReconciliationAssignee[]>(() => {
    const fromDetail = detail?.assignees ?? detail?.assignable_users ?? detail?.staff ?? [];
    if (fromDetail.length > 0) return fromDetail;
    const rows = staffQuery.data ?? [];
    const seen = new Set<number>();
    const options: ReconciliationAssignee[] = [];
    for (const row of rows) {
      const id = Number(row.user_id ?? row.user?.id ?? row.id ?? 0);
      if (!Number.isInteger(id) || id <= 0 || seen.has(id)) continue;
      seen.add(id);
      options.push({
        id,
        name: row.user?.name ?? `#${id}`,
        email: row.user?.email ?? null,
      });
    }
    return options;
  }, [detail, staffQuery.data]);

  const [savedMessage, setSavedMessage] = useState<string | null>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    panelRef.current?.focus();
    return () => {
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleSaved = async (updated: ReconciliationDetail | null) => {
    setSavedMessage("Đã lưu cập nhật đối soát.");
    if (updated) {
      queryClient.setQueryData(
        ["admin", "payment-reconciliations", tenantId, "detail", reconciliationId],
        updated,
      );
    }
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["admin", "payment-reconciliations", tenantId] }),
      query.refetch(),
    ]);
    onUpdated();
  };

  const assigneeOptions = staffOptions.length > 0
    ? staffOptions
    : detail?.assignee
      ? [detail.assignee]
      : [];
  const assigneeName = (id: number | null | undefined): string | null => {
    if (id === null || id === undefined) return null;
    const found = assigneeOptions.find((person) => person.id === id);
    return found ? personName(found) : `#${id}`;
  };

  return (
    <ModalOverlay onClose={onClose} className="bg-[var(--app-overlay)] backdrop-blur-sm">
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="reconciliation-detail-title"
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-card)] shadow-xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--app-border)] px-5 py-4">
          <div className="min-w-0">
            <h2 id="reconciliation-detail-title" className="text-base font-semibold text-[var(--app-card-foreground)]">
              Chi tiết đối soát #{reconciliationId}
            </h2>
            <p className="mt-0.5 text-xs text-[var(--app-muted-foreground)]">
              Lịch sử xử lý và phân công. Thao tác không tự đổi trạng thái đơn hàng.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng chi tiết đối soát"
            className="rounded-lg p-1.5 text-[var(--app-muted-foreground)] hover:bg-[var(--app-muted)] hover:text-[var(--app-card-foreground)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {query.isLoading ? (
            <p role="status" className="text-sm text-[var(--app-muted-foreground)]">Đang tải chi tiết…</p>
          ) : query.isError ? (
            <div role="alert" className="rounded-xl border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-4 py-3 text-sm text-[var(--app-danger)]">
              <p className="font-semibold">Không tải được chi tiết đối soát.</p>
              <p className="mt-1">
                {(query.error as { response?: { data?: { message?: string } } })?.response?.data?.message ??
                  "Lỗi kết nối hoặc bạn không có quyền xem dữ liệu này."}
              </p>
              <button
                type="button"
                onClick={() => void query.refetch()}
                className="mt-2 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-card)] px-3 py-1.5 text-xs font-semibold text-[var(--app-danger)]"
              >
                Thử lại
              </button>
            </div>
          ) : !detail ? (
            <p className="text-sm text-[var(--app-muted-foreground)]">Không tìm thấy dữ liệu đối soát.</p>
          ) : (
            <>
              <dl className="grid gap-3 text-sm sm:grid-cols-2">
                <div className="rounded-xl bg-[var(--app-muted)] px-3 py-2">
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]">Loại ngoại lệ</dt>
                  <dd className="mt-0.5 font-medium text-[var(--app-card-foreground)]">
                    {detail.issue ? ISSUE_LABEL[detail.issue] ?? detail.issue : "—"}
                  </dd>
                </div>
                <div className="rounded-xl bg-[var(--app-muted)] px-3 py-2">
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]">Trạng thái</dt>
                  <dd className="mt-0.5 font-medium text-[var(--app-card-foreground)]">
                    {detail.status ? STATUS_LABEL[detail.status] ?? detail.status : "—"}
                  </dd>
                </div>
                <div className="rounded-xl bg-[var(--app-muted)] px-3 py-2">
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]">Đơn hàng</dt>
                  <dd className="mt-0.5 font-medium text-[var(--app-card-foreground)]">
                    <OrderNumberLink orderId={detail.order_id} orderNumber={detail.order_number} />
                  </dd>
                </div>
                <div className="rounded-xl bg-[var(--app-muted)] px-3 py-2">
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]">Người phụ trách</dt>
                  <dd className="mt-0.5 font-medium text-[var(--app-card-foreground)]">
                    {personName(detail.assignee) ?? assigneeName(detail.assignee_id) ?? "Chưa phân công"}
                  </dd>
                </div>
                <div className="rounded-xl bg-[var(--app-muted)] px-3 py-2">
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]">Dự kiến</dt>
                  <dd className="mt-0.5 tabular-nums font-medium text-[var(--app-card-foreground)]">
                    {detail.expected_dong === null || detail.expected_dong === undefined ? "—" : formatMoney(detail.expected_dong)}
                  </dd>
                </div>
                <div className="rounded-xl bg-[var(--app-muted)] px-3 py-2">
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]">Thực nhận</dt>
                  <dd className="mt-0.5 tabular-nums font-semibold text-[var(--app-card-foreground)]">
                    {detail.received_dong === null || detail.received_dong === undefined ? "—" : formatMoney(detail.received_dong)}
                  </dd>
                </div>
                <div className="rounded-xl bg-[var(--app-muted)] px-3 py-2">
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]">Mã giao dịch</dt>
                  <dd className="mt-0.5 font-mono text-xs text-[var(--app-card-foreground)]">
                    {detail.transaction_id ?? detail.transfer_code ?? "—"}
                  </dd>
                </div>
                <div className="rounded-xl bg-[var(--app-muted)] px-3 py-2">
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]">Tài khoản nhận</dt>
                  <dd className="mt-0.5 text-sm text-[var(--app-card-foreground)]">
                    {detail.account_matches_shop === false
                      ? `Không khớp${detail.received_account_last4 ? ` (…${detail.received_account_last4})` : ""}`
                      : detail.account_matches_shop === true
                        ? "Khớp"
                        : "—"}
                  </dd>
                </div>
              </dl>

              {detail.reason ? (
                <div className="rounded-xl border border-[var(--app-border)] px-4 py-3 text-sm">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]">Lý do gần nhất</p>
                  <p className="mt-1 text-[var(--app-card-foreground)]">{detail.reason}</p>
                </div>
              ) : null}

              <section aria-labelledby="reconciliation-history-title">
                <h3 id="reconciliation-history-title" className="text-sm font-semibold text-[var(--app-card-foreground)]">
                  Lịch sử xử lý
                </h3>
                {history.length === 0 ? (
                  <p className="mt-2 text-sm text-[var(--app-muted-foreground)]">Chưa có lịch sử xử lý.</p>
                ) : (
                  <ol className="mt-2 space-y-2">
                    {history.map((entry, index) => {
                      const lines = historyDetailLines(entry);
                      const actor = personName(entry.actor) ?? entry.actor_name ?? (entry.actor_id ? `#${entry.actor_id}` : null);
                      return (
                        <li
                          key={entry.id ?? index}
                          className="rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-sm"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-medium text-[var(--app-card-foreground)]">{historyTitle(entry)}</span>
                            {entry.created_at ? (
                              <span className="text-xs text-[var(--app-muted-foreground)]">
                                {new Date(entry.created_at).toLocaleString("vi-VN")}
                              </span>
                            ) : null}
                          </div>
                          {lines.map((line, lineIndex) => (
                            <p key={lineIndex} className="mt-1 text-[var(--app-muted-foreground)]">{line}</p>
                          ))}
                          {actor ? (
                            <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">Thực hiện: {actor}</p>
                          ) : null}
                        </li>
                      );
                    })}
                  </ol>
                )}
              </section>

              <section aria-labelledby="reconciliation-update-title">
                <h3 id="reconciliation-update-title" className="text-sm font-semibold text-[var(--app-card-foreground)]">
                  Xử lý ngoại lệ
                </h3>
                {!canUpdate ? (
                  <p className="mt-2 text-sm text-[var(--app-muted-foreground)]">
                    Bạn chỉ có quyền xem đối soát; cần quyền cập nhật đơn hàng để phân công và đóng ngoại lệ.
                  </p>
                ) : !canWrite ? (
                  <p className="mt-2 text-sm text-[var(--app-muted-foreground)]">
                    Cửa hàng đang tạm dừng hoặc phiên hiện tại không có quyền ghi.
                  </p>
                ) : (
                  <>
                    {savedMessage ? (
                      <p role="status" className="mt-2 text-sm text-[var(--app-success)]">{savedMessage}</p>
                    ) : null}
                    <ReconciliationUpdateForm
                      key={`${detail.id}-${detail.status ?? ""}-${detail.assignee_id ?? ""}-${detail.updated_at ?? ""}`}
                      reconciliationId={reconciliationId}
                      headers={headers}
                      initialStatus={
                        detail.status === "resolved" || detail.status === "dismissed"
                          ? detail.status
                          : "open"
                      }
                      initialAssigneeId={detail.assignee_id ?? null}
                      initialReason={detail.reason ?? ""}
                      assigneeOptions={assigneeOptions}
                      onSaveStart={() => setSavedMessage(null)}
                      onSaved={handleSaved}
                      onError={() => setSavedMessage(null)}
                    />
                  </>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </ModalOverlay>
  );
}
