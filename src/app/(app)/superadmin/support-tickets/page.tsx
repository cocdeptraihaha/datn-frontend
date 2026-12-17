"use client";

import { Suspense, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { LifeBuoy, RefreshCw } from "lucide-react";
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
  StatusBadge,
  type ResourceColumn,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";

type TicketRow = {
  id: string | number;
  tenant_id?: string | null;
  created_by?: string | number | null;
  subject?: string | null;
  category?: string | null;
  priority?: string | null;
  status?: string | null;
  assigned_to?: string | number | null;
  last_reply_at?: string | null;
  resolved_at?: string | null;
  created_at?: string | null;
  messages?: Array<{ id?: string | number; body?: string | null }> | null;
};

const PRIORITY_LABEL: Record<string, string> = {
  low: "Thấp",
  normal: "Bình thường",
  high: "Cao",
  urgent: "Khẩn cấp",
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

function SupportTicketsContent({ initialStatus }: { initialStatus: string }) {
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.ticketsView);

  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(initialStatus);
  const [priority, setPriority] = useState("");
  const [tenantId, setTenantId] = useState("");
  const [assignedTo, setAssignedTo] = useState("");

  const params = useMemo(() => {
    const next: Record<string, string | number> = {};
    if (status) next.status = status;
    if (tenantId.trim()) next.tenant_id = tenantId.trim();
    if (assignedTo.trim()) next.assigned_to = assignedTo.trim();
    return next;
  }, [status, tenantId, assignedTo]);

  const list = useSuperAdminList<TicketRow>("support-tickets", params, canView);
  const rows = useMemo(() => {
    const query = search.trim().toLowerCase();
    return list.rows.filter((ticket) => {
      if (query && !(ticket.subject || "").toLowerCase().includes(query)) return false;
      if (priority && (ticket.priority || "normal").toLowerCase() !== priority) return false;
      return true;
    });
  }, [list.rows, search, priority]);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader eyebrow="Hỗ trợ khách hàng" title="Yêu cầu hỗ trợ" />
        <AccessDeniedBlock message="Bạn không có quyền xem ticket (tickets.view)." />
      </div>
    );
  }

  const columns: ResourceColumn<TicketRow>[] = [
    {
      key: "subject",
      header: "Yêu cầu",
      render: (ticket) => (
        <div>
          <Link
            href={`/superadmin/support-tickets/${encodeURIComponent(String(ticket.id))}`}
            className={cn("font-semibold text-[var(--sa-accent)] hover:underline", SA_FOCUS)}
          >
            {ticket.subject?.trim() || `Ticket #${ticket.id}`}
          </Link>
          <p className={cn("mt-0.5 text-xs", SA_MUTED)}>
            {ticket.category ? `${ticket.category} · ` : ""}
            {ticket.messages?.length ? `${ticket.messages.length} tin nhắn` : "Chưa có tin nhắn"}
          </p>
        </div>
      ),
    },
    {
      key: "tenant",
      header: "Cửa hàng",
      render: (ticket) =>
        ticket.tenant_id ? (
          <Link
            href={`/superadmin/tenants/${encodeURIComponent(ticket.tenant_id)}`}
            className={cn("font-mono text-xs font-medium text-[var(--sa-accent)] hover:underline", SA_FOCUS)}
          >
            {ticket.tenant_id}
          </Link>
        ) : (
          <span className={cn("text-xs", SA_MUTED)}>—</span>
        ),
    },
    {
      key: "prioridad",
      header: "Ưu tiên",
      render: (ticket) => {
        const key = (ticket.priority || "normal").toLowerCase();
        return (
          <StatusBadge
            status={key === "urgent" || key === "high" ? "failed" : key === "low" ? "muted" : "pending"}
            label={PRIORITY_LABEL[key] ?? ticket.priority ?? "Bình thường"}
          />
        );
      },
    },
    {
      key: "status",
      header: "Trạng thái",
      render: (ticket) => <StatusBadge status={ticket.status || "open"} />,
    },
    {
      key: "assignee",
      header: "Phụ trách",
      render: (ticket) => (
        <span className={cn("text-xs", ticket.assigned_to ? "" : SA_MUTED)}>
          {ticket.assigned_to ? `#${ticket.assigned_to}` : "Chưa phân công"}
        </span>
      ),
    },
    {
      key: "updated",
      header: "Cập nhật",
      className: "whitespace-nowrap",
      render: (ticket) => (
        <span className={cn("text-xs", SA_MUTED)}>{dateTime(ticket.last_reply_at || ticket.created_at)}</span>
      ),
    },
  ];

  return (
    <div className="space-y-4 sm:space-y-6">
      <PageHeader
        eyebrow="Hỗ trợ khách hàng"
        title="Yêu cầu hỗ trợ từ merchant"
        description="Tiếp nhận, phân công, phản hồi và đóng/mở lại ticket. Ticket được cô lập theo cửa hàng: cửa hàng A không thấy ticket của B; merchant vẫn gửi được ticket khi shop bị tạm khóa."
        actions={
          <button type="button" onClick={() => void list.refetch()} disabled={list.isFetching} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
            <RefreshCw className={cn("h-4 w-4", list.isFetching && "motion-safe:animate-spin")} aria-hidden="true" /> Làm mới
          </button>
        }
      />

      <Panel title="Bộ lọc ticket">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label htmlFor="ticket-search" className={SA_LABEL}>Tìm theo tiêu đề</label>
            <input
              id="ticket-search"
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Tiêu đề…"
              className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)}
            />
          </div>
          <div>
            <label htmlFor="ticket-status" className={SA_LABEL}>Trạng thái</label>
            <select id="ticket-status" value={status} onChange={(event) => setStatus(event.target.value)} className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}>
              <option value="">Tất cả</option>
              <option value="open">Đang mở</option>
              <option value="pending">Chờ xử lý</option>
              <option value="resolved">Đã xử lý</option>
              <option value="closed">Đã đóng</option>
            </select>
          </div>
          <div>
            <label htmlFor="ticket-priority" className={SA_LABEL}>Ưu tiên</label>
            <select id="ticket-priority" value={priority} onChange={(event) => setPriority(event.target.value)} className={cn(SA_SELECT, "mt-1.5", SA_FOCUS)}>
              <option value="">Tất cả</option>
              <option value="low">Thấp</option>
              <option value="normal">Bình thường</option>
              <option value="high">Cao</option>
              <option value="urgent">Khẩn cấp</option>
            </select>
          </div>
          <div>
            <label htmlFor="ticket-tenant" className={SA_LABEL}>Mã cửa hàng</label>
            <input id="ticket-tenant" value={tenantId} onChange={(event) => setTenantId(event.target.value)} className={cn(SA_INPUT, "mt-1.5 font-mono", SA_FOCUS)} placeholder="shop-a" />
          </div>
          <div>
            <label htmlFor="ticket-assignee" className={SA_LABEL}>Người phụ trách (ID)</label>
            <input id="ticket-assignee" type="number" min="1" value={assignedTo} onChange={(event) => setAssignedTo(event.target.value)} className={cn(SA_INPUT, "mt-1.5", SA_FOCUS)} />
          </div>
        </div>
      </Panel>

      <ResourceTable
        label="Danh sách yêu cầu hỗ trợ"
        rows={rows}
        columns={columns}
        rowKey={(ticket) => ticket.id}
        loading={list.isLoading}
        error={list.isError ? list.error : null}
        isFetching={list.isFetching}
        onRetry={() => void list.refetch()}
        itemLabel="ticket"
        emptyMessage="Chưa có yêu cầu hỗ trợ nào."
        minWidth={1040}
      />

      <Notice tone="muted">
        Số ticket đang mở trên dashboard dùng cùng nguồn dữ liệu với danh sách này (trạng thái open/pending).
      </Notice>

      <p className={cn("flex items-center gap-2 text-xs", SA_MUTED)}>
        <LifeBuoy className="h-3.5 w-3.5" aria-hidden="true" />
        Ticket mới do merchant tạo qua `/api/admin/support-tickets`; Super Admin phân công cho nhân sự nền tảng.
      </p>
    </div>
  );
}

function TicketsFallback() {
  return (
    <div className="space-y-4">
      <PageHeader eyebrow="Hỗ trợ khách hàng" title="Yêu cầu hỗ trợ" />
      <LoadingBlock label="Đang tải bộ lọc…" />
    </div>
  );
}

function TicketsSearchParams() {
  const searchParams = useSearchParams();
  return <SupportTicketsContent initialStatus={searchParams.get("status")?.trim() || ""} />;
}

export default function SuperAdminSupportTicketsPage() {
  return (
    <Suspense fallback={<TicketsFallback />}>
      <TicketsSearchParams />
    </Suspense>
  );
}
