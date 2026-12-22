"use client";

import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { useSuperAdminList } from "@/lib/superadmin/api";
import { PERMISSIONS } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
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
  type ResourceColumn,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import { DatePicker } from "@/components/ui/date-picker";
import { DateRangePresets } from "@/components/ui/date-range-presets";
import { formatVnDateTime } from "@/lib/date-utils";
import { useDateRangeFilter } from "@/hooks/use-date-range-filter";

type AuditLogItem = {
  id?: string | number;
  created_at?: string | null;
  actor_id?: string | number | null;
  actor_email?: string | null;
  actor_role?: string | null;
  actor?: { name?: string | null; email?: string | null } | string | null;
  user?: { name?: string | null; email?: string | null } | null;
  action?: string | null;
  event?: string | null;
  target_type?: string | null;
  target_id?: string | number | null;
  target?: { type?: string | null; id?: string | number | null; label?: string | null } | string | null;
  reason?: string | null;
  result?: string | null;
  status?: string | null;
  changes?: unknown;
  diff?: unknown;
  metadata?: unknown;
  ip_address?: string | null;
  ip?: string | null;
  user_agent?: string | null;
};

const PER_PAGE = 20;

const dateTime = (value?: string | null): string => formatVnDateTime(value);

const actorText = (log: AuditLogItem): string => {
  if (typeof log.actor === "string") return log.actor;
  return (
    log.actor_email?.trim() ||
    log.actor?.name?.trim() ||
    log.actor?.email?.trim() ||
    log.user?.name?.trim() ||
    log.user?.email?.trim() ||
    (log.actor_id !== undefined && log.actor_id !== null ? `#${log.actor_id}` : "Hệ thống")
  );
};

const targetText = (log: AuditLogItem): string => {
  if (typeof log.target === "string") return log.target;
  const type = log.target?.type || log.target_type || "";
  const id = log.target?.id ?? log.target_id;
  const label = log.target?.label?.trim();
  if (label) return label;
  if (type || id !== undefined) return `${type}${id !== undefined && id !== null ? ` #${id}` : ""}`.trim();
  return "—";
};

const changesValue = (log: AuditLogItem): unknown => log.changes ?? log.diff ?? log.metadata ?? null;

function ResultBadge({ label, value }: { label: string; value: string }) {
  const tone =
    value === "success" || value === "succeeded" || value === "ok"
      ? "border-[color:var(--sa-accent)] text-[var(--sa-accent)]"
      : value === "denied" || value === "forbidden" || value === "failed" || value === "failure"
        ? "border-[color:var(--sa-danger)] text-[var(--sa-danger)]"
        : "border-[var(--sa-border)] text-[var(--sa-muted)]";
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium", tone)}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

export default function AuditLogsList({
  initialTargetId,
  initialTargetType,
}: {
  initialTargetId: string;
  initialTargetType: string;
}) {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.auditLogsView);

  const [actorId, setActorId] = useState("");
  const [action, setAction] = useState("");
  const [status, setStatus] = useState("");
  const [targetType, setTargetType] = useState(initialTargetType);
  const [targetId, setTargetId] = useState(initialTargetId);
  const {
    from,
    to,
    setFrom: setFromFilter,
    setTo: setToFilter,
    setRange: setDateRange,
  } = useDateRangeFilter();
  const setFrom = (value: string) => {
    setFromFilter(value);
    setPage(1);
  };
  const setTo = (value: string) => {
    setToFilter(value);
    setPage(1);
  };
  const [page, setPage] = useState(1);

  const params = useMemo(() => {
    const next: Record<string, string | number> = { page, per_page: PER_PAGE };
    if (actorId.trim()) next.actor_id = actorId.trim();
    if (action.trim()) next.action = action.trim();
    if (status) next.status = status;
    if (targetType.trim()) next.target_type = targetType.trim();
    if (targetId.trim()) next.target_id = targetId.trim();
    if (from) next.from = from;
    if (to) next.to = to;
    return next;
  }, [page, actorId, action, status, targetType, targetId, from, to]);

  const list = useSuperAdminList<AuditLogItem>("audit-logs", params, canView);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Quản trị hệ thống" title="Nhật ký kiểm toán" />
        <AccessDeniedBlock message="Bạn không có quyền xem nhật ký kiểm toán (audit-logs.view)." />
      </div>
    );
  }

  const columns: ResourceColumn<AuditLogItem>[] = [
    {
      key: "time",
      header: "Thời điểm",
      className: "whitespace-nowrap",
      render: (log) => <span className={cn("text-xs", SA_MUTED)}>{dateTime(log.created_at)}</span>,
    },
    {
      key: "actor",
      header: "Người thực hiện",
      render: (log) => (
        <div>
          <p className="font-medium">{actorText(log)}</p>
          {log.ip_address || log.ip ? (
            <p className={cn("text-xs font-mono", SA_MUTED)}>{log.ip_address || log.ip}</p>
          ) : null}
        </div>
      ),
    },
    {
      key: "action",
      header: "Hành động",
      render: (log) => <span className="font-mono text-xs">{log.action || log.event || "—"}</span>,
    },
    {
      key: "target",
      header: "Đối tượng",
      render: (log) => <span className="text-xs">{targetText(log)}</span>,
    },
    {
      key: "reason",
      header: "Lý do",
      render: (log) => <span className={cn("text-xs", SA_MUTED)}>{log.reason?.trim() || "—"}</span>,
    },
    {
      key: "result",
      header: "Kết quả",
      render: (log) => {
        const value = (log.result ?? log.status ?? "").toLowerCase();
        const label =
          value === "success" || value === "succeeded" || value === "ok"
            ? "Thành công"
            : value === "denied" || value === "forbidden"
              ? "Bị từ chối"
              : value === "failed" || value === "failure"
                ? "Thất bại"
                : log.result || log.status || "Chưa rõ";
        return <ResultBadge label={label} value={value} />;
      },
    },
    {
      key: "changes",
      header: "Thay đổi (đã che dữ liệu nhạy cảm)",
      render: (log) => {
        const changes = changesValue(log);
        if (changes === null || changes === undefined) return <span className={SA_MUTED}>—</span>;
        return (
          <details className="max-w-[280px]">
            <summary className={cn("cursor-pointer text-xs font-medium text-[var(--sa-accent)]", SA_FOCUS)}>
              Xem thay đổi
            </summary>
            <pre className="mt-1 max-h-48 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-[var(--sa-panel-raised)] p-2 text-[11px]">
              {typeof changes === "string" ? changes : JSON.stringify(changes, null, 2)}
            </pre>
          </details>
        );
      },
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Quản trị hệ thống"
        title="Nhật ký kiểm toán"
        description="Lịch sử thao tác quản trị: người thực hiện, thời điểm, đối tượng, lý do, kết quả và thay đổi đã che dữ liệu nhạy cảm. Nhật ký chỉ đọc; người vận hành không sửa được."
        actions={
          <button
            type="button"
            onClick={() => void list.refetch()}
            disabled={list.isFetching}
            className={cn(SA_BTN_SECONDARY, SA_FOCUS)}
          >
            <RefreshCw className={cn("h-4 w-4", list.isFetching && "motion-safe:animate-spin")} aria-hidden="true" />
            Làm mới
          </button>
        }
      />

      <Panel title="Bộ lọc nhật ký">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="audit-status" className={SA_LABEL}>Kết quả</label>
            <select
              id="audit-status"
              value={status}
              onChange={(event) => {
                setStatus(event.target.value);
                setPage(1);
              }}
              className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}
            >
              <option value="">Tất cả</option>
              <option value="success">Thành công</option>
              <option value="denied">Bị từ chối</option>
              <option value="failed">Thất bại</option>
            </select>
          </div>
          <div>
            <label htmlFor="audit-action" className={SA_LABEL}>Hành động</label>
            <input
              id="audit-action"
              value={action}
              onChange={(event) => {
                setAction(event.target.value);
                setPage(1);
              }}
              placeholder="tenants.status…"
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
          </div>
          <div>
            <label htmlFor="audit-actor" className={SA_LABEL}>Mã người thực hiện (actor_id)</label>
            <input
              id="audit-actor"
              type="number"
              min="1"
              value={actorId}
              onChange={(event) => {
                setActorId(event.target.value);
                setPage(1);
              }}
              placeholder="ID tài khoản"
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
          </div>
          <div>
            <label htmlFor="audit-target-type" className={SA_LABEL}>Loại đối tượng</label>
            <input
              id="audit-target-type"
              value={targetType}
              onChange={(event) => {
                setTargetType(event.target.value);
                setPage(1);
              }}
              placeholder="tenant, user, plan…"
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
          </div>
          <div>
            <label htmlFor="audit-target-id" className={SA_LABEL}>Mã đối tượng</label>
            <input
              id="audit-target-id"
              value={targetId}
              onChange={(event) => {
                setTargetId(event.target.value);
                setPage(1);
              }}
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
          </div>
          <div>
            <label htmlFor="audit-from" className={SA_LABEL}>Từ ngày</label>
            <DatePicker
              id="audit-from"
              mode="date"
              tone="superadmin"
              value={from}
              onChange={setFrom}
              className="mt-1.5"
            />
          </div>
          <div>
            <label htmlFor="audit-to" className={SA_LABEL}>Đến ngày</label>
            <DatePicker
              id="audit-to"
              mode="date"
              tone="superadmin"
              value={to}
              onChange={setTo}
              className="mt-1.5"
            />
          </div>
        </div>
        <DateRangePresets
          tone="superadmin"
          className="mt-3"
          onSelect={(range) => {
            setDateRange(range);
            setPage(1);
          }}
        />
      </Panel>

      <Notice tone="muted">
        Bộ lọc `status=success|denied|failed` và `actor_id`. Tìm theo hành động/đối tượng dùng khớp chính xác. Dữ liệu nhạy cảm do backend che trước khi trả về.
      </Notice>

      <ResourceTable
        label="Nhật ký kiểm toán"
        rows={list.rows}
        columns={columns}
        rowKey={(log, index) => String(log.id ?? `${log.created_at ?? ""}-${index}`)}
        loading={list.isLoading}
        error={list.isError ? list.error : null}
        isFetching={list.isFetching}
        onRetry={() => void list.refetch()}
        pageInfo={list.pageInfo}
        onPageChange={setPage}
        itemLabel="bản ghi"
        emptyMessage="Không có bản ghi nhật ký nào phù hợp."
        minWidth={1100}
      />
    </div>
  );
}

export function AuditLogsFallback() {
  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Quản trị hệ thống" title="Nhật ký kiểm toán" />
      <LoadingBlock label="Đang tải bộ lọc…" />
    </div>
  );
}
