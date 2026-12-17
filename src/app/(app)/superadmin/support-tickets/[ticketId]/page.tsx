"use client";

import { use, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  MessageSquare,
  RefreshCw,
  Send,
  UserCog,
} from "lucide-react";
import api from "@/lib/api";
import { toast } from "sonner";
import {
  describeMutationError,
  firstFieldError,
  getApiFieldErrors,
  isApiUnavailable,
  useSuperAdminDetail,
} from "@/lib/superadmin/api";
import { PERMISSIONS, superadminEndpoint } from "@/lib/superadmin/contract";
import { useSuperAdminAccess } from "@/components/superadmin/SuperAdminAccess";
import {
  AccessDeniedBlock,
  EmptyBlock,
  ErrorBlock,
  FieldError,
  LoadingBlock,
  Notice,
  PageHeader,
  Panel,
  RetryButton,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_INPUT,
  SA_LABEL,
  SA_MUTED,
  StatusBadge,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";

type TicketMessage = {
  id?: string | number;
  author_type?: string | null;
  author_id?: string | number | null;
  body?: string | null;
  is_internal?: boolean | null;
  created_at?: string | null;
};

type TicketDetail = {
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
  messages?: TicketMessage[] | null;
  tenant?: { id?: string; name?: string | null; status?: string | null } | null;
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

const authorLabel = (message: TicketMessage): string => {
  const type = message.author_type === "platform" ? "Nền tảng" : message.author_type === "tenant" ? "Merchant" : message.author_type || "Không rõ";
  return message.author_id !== null && message.author_id !== undefined ? `${type} #${message.author_id}` : type;
};

function TicketDetailContent({ params }: { params: Promise<{ ticketId: string }> }) {
  const { ticketId } = use(params);
  const access = useSuperAdminAccess();
  const canView = access.can(PERMISSIONS.ticketsView);
  const canManage = access.can(PERMISSIONS.ticketsManage);

  const query = useSuperAdminDetail<TicketDetail>("support-tickets", ticketId, canView);
  const ticket = query.data ?? null;

  const [replyBody, setReplyBody] = useState("");
  const [internalOnly, setInternalOnly] = useState(false);
  const [replyBusy, setReplyBusy] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);

  if (!canView) {
    return (
      <div className="space-y-4">
        <PageHeader title="Chi tiết yêu cầu hỗ trợ" />
        <AccessDeniedBlock message="Bạn không có quyền xem ticket (tickets.view)." />
      </div>
    );
  }

  const sendReply = async () => {
    if (!ticket || replyBusy) return;
    if (!replyBody.trim()) {
      setReplyError("Vui lòng nhập nội dung phản hồi.");
      return;
    }
    setReplyBusy(true);
    setReplyError(null);
    try {
      await api.post(`${superadminEndpoint("support-tickets", String(ticket.id))}/messages`, {
        body: replyBody.trim(),
        is_internal: internalOnly,
      });
      toast.success(internalOnly ? "Đã thêm ghi chú nội bộ." : "Đã gửi phản hồi tới merchant.");
      setReplyBody("");
      setInternalOnly(false);
      void query.refetch();
    } catch (error: unknown) {
      const fieldErrors = getApiFieldErrors(error);
      const message =
        firstFieldError(fieldErrors, "body") ||
        describeMutationError(error, "Gửi phản hồi thất bại.");
      setReplyError(message);
      toast.error(message);
    } finally {
      setReplyBusy(false);
    }
  };

  const messages = Array.isArray(ticket?.messages) ? ticket.messages : [];
  const tenantId = ticket?.tenant?.id ?? ticket?.tenant_id ?? null;

  return (
    <div className="mx-auto w-full max-w-4xl space-y-4 sm:space-y-6">
      <Link
        href="/superadmin/support-tickets"
        className={cn(
          "inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-[var(--sa-muted)] transition hover:text-[var(--sa-text)]",
          SA_FOCUS,
        )}
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Danh sách yêu cầu hỗ trợ
      </Link>

      <PageHeader
        eyebrow="Chi tiết ticket"
        title={ticket?.subject?.trim() || (query.isLoading ? "Đang tải ticket…" : "Chi tiết yêu cầu hỗ trợ")}
        description={ticket ? `Mã ticket: ${String(ticket.id)}` : undefined}
        actions={
          <button type="button" onClick={() => void query.refetch()} disabled={query.isFetching} className={cn(SA_BTN_SECONDARY, SA_FOCUS)}>
            <RefreshCw className={cn("h-4 w-4", query.isFetching && "motion-safe:animate-spin")} aria-hidden="true" /> Làm mới
          </button>
        }
      />

      {query.isLoading ? (
        <LoadingBlock label="Đang tải ticket…" />
      ) : query.isError ? (
        <div className="space-y-3">
          {isApiUnavailable(query.error) ? (
            <Notice tone="warning" title="Không tải được ticket" role="alert">
              Không tìm thấy ticket hoặc API chi tiết ticket chưa sẵn sàng ({superadminEndpoint("support-tickets", ticketId)}).
            </Notice>
          ) : (
            <ErrorBlock error={query.error} title="Không tải được ticket" onRetry={() => void query.refetch()} retrying={query.isFetching} />
          )}
          <RetryButton onClick={() => void query.refetch()} busy={query.isFetching} />
        </div>
      ) : !ticket ? (
        <EmptyBlock>Không có dữ liệu ticket.</EmptyBlock>
      ) : (
        <>
          <Panel title="Thông tin ticket" description="Ticket được cô lập theo cửa hàng; cửa hàng khác không thấy ticket này.">
            <dl className="grid gap-3 sm:grid-cols-2">
              <div>
                <dt className={cn("text-xs", SA_MUTED)}>Cửa hàng</dt>
                <dd className="mt-0.5 text-sm font-medium">
                  {tenantId ? (
                    <Link
                      href={`/superadmin/tenants/${encodeURIComponent(tenantId)}`}
                      className={cn("text-[var(--sa-accent)] hover:underline", SA_FOCUS)}
                    >
                      {ticket.tenant?.name?.trim() || tenantId}
                    </Link>
                  ) : (
                    "Chưa gắn cửa hàng"
                  )}
                  {ticket.tenant?.status ? <span className="ml-2"><StatusBadge status={ticket.tenant.status} /></span> : null}
                </dd>
              </div>
              <div>
                <dt className={cn("text-xs", SA_MUTED)}>Người tạo</dt>
                <dd className="mt-0.5 text-sm">
                  {ticket.created_by !== null && ticket.created_by !== undefined ? `#${ticket.created_by}` : "—"}
                  {ticket.category ? ` · Danh mục: ${ticket.category}` : ""}
                </dd>
              </div>
              <div>
                <dt className={cn("text-xs", SA_MUTED)}>Trạng thái</dt>
                <dd className="mt-0.5"><StatusBadge status={ticket.status || "open"} /></dd>
              </div>
              <div>
                <dt className={cn("text-xs", SA_MUTED)}>Ưu tiên</dt>
                <dd className="mt-0.5">
                  <StatusBadge
                    status={(ticket.priority || "normal") === "urgent" || (ticket.priority || "normal") === "high" ? "failed" : "pending"}
                    label={PRIORITY_LABEL[(ticket.priority || "normal").toLowerCase()] ?? ticket.priority ?? "Bình thường"}
                  />
                </dd>
              </div>
              <div>
                <dt className={cn("text-xs", SA_MUTED)}>Người phụ trách</dt>
                <dd className="mt-0.5 text-sm">
                  {ticket.assigned_to !== null && ticket.assigned_to !== undefined ? `#${ticket.assigned_to}` : "Chưa phân công"}
                </dd>
              </div>
              <div>
                <dt className={cn("text-xs", SA_MUTED)}>Tạo lúc</dt>
                <dd className="mt-0.5 text-sm">{dateTime(ticket.created_at)}</dd>
              </div>
              {ticket.resolved_at ? (
                <div>
                  <dt className={cn("text-xs", SA_MUTED)}>Đã giải quyết lúc</dt>
                  <dd className="mt-0.5 text-sm">{dateTime(ticket.resolved_at)}</dd>
                </div>
              ) : null}
            </dl>
          </Panel>

          <Panel title="Trao đổi" actions={<MessageSquare className="h-4 w-4 text-[var(--sa-accent)]" aria-hidden="true" />}>
            {messages.length === 0 ? (
              <EmptyBlock>Chưa có trao đổi nào.</EmptyBlock>
            ) : (
              <ul className="space-y-2">
                {messages.map((message, index) => (
                  <li key={message.id ?? index} className="rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] p-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{authorLabel(message)}</span>
                      {message.is_internal ? <StatusBadge status="pending" label="Ghi chú nội bộ" /> : null}
                      <span className={cn("text-xs", SA_MUTED)}>{dateTime(message.created_at)}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap break-words leading-6">{message.body || "—"}</p>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          {canManage ? (
            <>
              <TicketActionPanel ticket={ticket} onSaved={() => void query.refetch()} />

              <Panel title="Phản hồi merchant" actions={<Send className="h-4 w-4 text-[var(--sa-accent)]" aria-hidden="true" />}>
                <div className="space-y-2">
                  <label htmlFor="ticket-reply-body" className={SA_LABEL}>Nội dung phản hồi</label>
                  <textarea
                    id="ticket-reply-body"
                    value={replyBody}
                    onChange={(event) => {
                      setReplyBody(event.target.value);
                      setReplyError(null);
                    }}
                    rows={4}
                    className={cn(SA_INPUT, "h-auto py-2", SA_FOCUS)}
                    placeholder="Nhập nội dung gửi merchant…"
                  />
                  <FieldError id="ticket-reply-error" message={replyError || undefined} />
                </div>
                <label className="mt-2 flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={internalOnly}
                    onChange={(event) => setInternalOnly(event.target.checked)}
                    className="h-4 w-4"
                  />
                  Ghi chú nội bộ (merchant không thấy)
                </label>
                <div className="mt-3 flex justify-end">
                  <button type="button" onClick={() => void sendReply()} disabled={replyBusy} className={cn(SA_BTN, SA_FOCUS)}>
                    <Send className="h-4 w-4" aria-hidden="true" />
                    {replyBusy ? "Đang gửi…" : internalOnly ? "Lưu ghi chú nội bộ" : "Gửi phản hồi"}
                  </button>
                </div>
                <p className={cn("mt-3 text-xs", SA_MUTED)}>Nội dung được giữ nguyên khi gửi lỗi để gửi lại. Ticket đã đóng sẽ tự mở lại khi có phản hồi nền tảng.</p>
              </Panel>
            </>
          ) : (
            <Notice tone="muted">Bạn chỉ có quyền xem ticket; không thể phân công, phản hồi hoặc đổi trạng thái.</Notice>
          )}
        </>
      )}
    </div>
  );
}

function TicketActionPanel({ ticket, onSaved }: { ticket: TicketDetail; onSaved: () => void }) {
  const [assigneeId, setAssigneeId] = useState(
    ticket.assigned_to !== null && ticket.assigned_to !== undefined ? String(ticket.assigned_to) : "",
  );
  const [busyKind, setBusyKind] = useState<"assign" | "close" | "reopen" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const endpoint = superadminEndpoint("support-tickets", String(ticket.id));
  const status = (ticket.status || "open").toLowerCase();

  const assign = async () => {
    if (busyKind) return;
    if (!/^[1-9]\d*$/.test(assigneeId.trim())) {
      setError("Vui lòng nhập ID nhân sự nền tảng (số nguyên dương).");
      return;
    }
    setBusyKind("assign");
    setError(null);
    try {
      await api.post(`${endpoint}/assign`, { assigned_to: Number(assigneeId.trim()) });
      toast.success("Đã phân công ticket.");
      onSaved();
    } catch (err: unknown) {
      const fieldErrors = getApiFieldErrors(err);
      const message =
        firstFieldError(fieldErrors, "assigned_to") ||
        describeMutationError(err, "Phân công ticket thất bại.");
      setError(message);
      toast.error(message);
    } finally {
      setBusyKind(null);
    }
  };

  const toggleStatus = async () => {
    if (busyKind) return;
    const isClosed = status === "closed" || status === "resolved";
    setBusyKind(isClosed ? "reopen" : "close");
    setError(null);
    try {
      await api.post(`${endpoint}/${isClosed ? "reopen" : "close"}`);
      toast.success(isClosed ? "Đã mở lại ticket." : "Đã đóng ticket.");
      onSaved();
    } catch (err: unknown) {
      const message = describeMutationError(err, isClosed ? "Mở lại ticket thất bại." : "Đóng ticket thất bại.");
      setError(message);
      toast.error(message);
    } finally {
      setBusyKind(null);
    }
  };

  const isClosed = status === "closed" || status === "resolved";

  return (
    <Panel title="Phân công & trạng thái" actions={<UserCog className="h-4 w-4 text-[var(--sa-accent)]" aria-hidden="true" />}>
      <div className="space-y-3">
        <div>
          <label htmlFor="ticket-detail-assignee" className={SA_LABEL}>ID nhân sự nền tảng phụ trách</label>
          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
            <input
              id="ticket-detail-assignee"
              type="number"
              min="1"
              value={assigneeId}
              onChange={(event) => {
                setAssigneeId(event.target.value);
                setError(null);
              }}
              placeholder="Ví dụ: 7"
              className={cn(SA_INPUT, SA_FOCUS)}
            />
            <button type="button" onClick={() => void assign()} disabled={busyKind !== null} className={cn(SA_BTN_SECONDARY, "shrink-0", SA_FOCUS)}>
              {busyKind === "assign" ? "Đang lưu…" : "Phân công"}
            </button>
          </div>
          <p className={cn("mt-1 text-xs", SA_MUTED)}>Chỉ phân công được cho nhân sự nền tảng có quyền platform.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void toggleStatus()}
            disabled={busyKind !== null}
            className={cn(isClosed ? SA_BTN : SA_BTN_SECONDARY, SA_FOCUS)}
          >
            {busyKind === "close" || busyKind === "reopen"
              ? "Đang cập nhật…"
              : isClosed
                ? "Mở lại ticket"
                : "Đóng ticket"}
          </button>
          <span className={cn("self-center text-xs", SA_MUTED)}>
            Trạng thái hiện tại: {ticket.status || "open"}
            {ticket.resolved_at ? ` · Giải quyết lúc ${dateTime(ticket.resolved_at)}` : ""}
          </span>
        </div>
        {error ? (
          <Notice tone="danger" role="alert">
            {error}
          </Notice>
        ) : null}
      </div>
    </Panel>
  );
}

export default function SuperAdminTicketDetailPage({ params }: { params: Promise<{ ticketId: string }> }) {
  return <TicketDetailContent params={params} />;
}
