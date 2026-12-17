"use client";

import { use, useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, MessageSquare, RefreshCw, Send } from "lucide-react";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { toast } from "sonner";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-canvas)]";

type TicketMessage = {
  id?: string | number;
  author_type?: string | null;
  author_id?: string | number | null;
  body?: string | null;
  created_at?: string | null;
};

type TicketDetail = {
  id: string | number;
  subject?: string | null;
  category?: string | null;
  priority?: string | null;
  status?: string | null;
  created_at?: string | null;
  messages?: TicketMessage[] | null;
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

export default function AdminSupportTicketDetailPage({ params }: { params: Promise<{ ticketId: string }> }) {
  const { ticketId } = use(params);
  const { can, loading } = useAdminAccess();
  const allowed = loading || can("orders.view");

  const query = useQuery({
    queryKey: ["admin", "support-tickets", "detail", ticketId],
    queryFn: async () =>
      unwrapData<TicketDetail | null>(
        (await api.get(`/admin/support-tickets/${encodeURIComponent(ticketId)}`)).data,
      ) ?? null,
    enabled: allowed && can("orders.view"),
  });

  const ticket = query.data ?? null;
  const [reply, setReply] = useState("");
  const [replyBusy, setReplyBusy] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);

  const sendReply = async () => {
    if (!ticket || replyBusy) return;
    if (!reply.trim()) {
      setReplyError("Vui lòng nhập nội dung phản hồi.");
      return;
    }
    setReplyBusy(true);
    setReplyError(null);
    try {
      await api.post(`/admin/support-tickets/${encodeURIComponent(String(ticket.id))}/messages`, {
        body: reply.trim(),
      });
      toast.success("Đã gửi phản hồi.");
      setReply("");
      void query.refetch();
    } catch (error: unknown) {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        "Không gửi được phản hồi.";
      setReplyError(message);
      toast.error(message);
    } finally {
      setReplyBusy(false);
    }
  };

  if (!loading && !can("orders.view")) {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold text-[var(--app-card-foreground)]">Chi tiết yêu cầu hỗ trợ</h1>
        <p role="alert" className="admin-card p-4 text-sm text-[var(--app-card-foreground)]">
          Bạn không có quyền xem yêu cầu hỗ trợ (orders.view).
        </p>
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-3xl space-y-4">
      <Link href="/admin/support-tickets" className={`inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-[var(--app-muted-foreground)] hover:text-[var(--app-card-foreground)] ${FOCUS}`}>
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Danh sách yêu cầu
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--app-card-foreground)]">
            {ticket?.subject?.trim() || (query.isPending ? "Đang tải yêu cầu…" : "Chi tiết yêu cầu hỗ trợ")}
          </h1>
          {ticket ? (
            <p className="mt-1 text-sm text-[var(--app-muted-foreground)]">
              Trạng thái: {ticket.status || "open"} · Ưu tiên: {ticket.priority || "normal"}
              {ticket.category ? ` · ${ticket.category}` : ""} · Tạo: {dateTime(ticket.created_at)}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
          className={`inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] ${FOCUS}`}
        >
          <RefreshCw className={`h-4 w-4 ${query.isFetching ? "animate-spin" : ""}`} aria-hidden="true" /> Làm mới
        </button>
      </header>

      {query.isPending ? (
        <p role="status" className="admin-card p-4 text-sm text-[var(--app-muted-foreground)]">Đang tải chi tiết yêu cầu…</p>
      ) : query.isError ? (
        <div role="alert" className="admin-card space-y-2 p-4 text-sm text-[var(--app-card-foreground)]">
          <p>Không tải được yêu cầu hỗ trợ này.</p>
          <button type="button" onClick={() => void query.refetch()} className={`inline-flex min-h-11 items-center rounded-lg px-2 font-semibold text-[var(--app-accent-foreground)] ${FOCUS}`}>
            Thử lại
          </button>
        </div>
      ) : !ticket ? (
        <p className="admin-card p-4 text-sm text-[var(--app-muted-foreground)]">Không có dữ liệu yêu cầu.</p>
      ) : (
        <>
          <div className="admin-card space-y-2 p-4 sm:p-5" aria-label="Trao đổi yêu cầu hỗ trợ">
            <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--app-card-foreground)]">
              <MessageSquare className="h-4 w-4 text-[var(--app-accent-foreground)]" aria-hidden="true" /> Trao đổi
            </h2>
            {(ticket.messages ?? []).length === 0 ? (
              <p className="text-sm text-[var(--app-muted-foreground)]">Chưa có trao đổi nào.</p>
            ) : (
              <ul className="space-y-2">
                {(ticket.messages ?? []).map((message, index) => (
                  <li key={message.id ?? index} className="rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)] p-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--app-muted-foreground)]">
                      <span className="font-semibold text-[var(--app-card-foreground)]">
                        {message.author_type === "platform"
                          ? `Nền tảng${message.author_id ? ` #${message.author_id}` : ""}`
                          : `Cửa hàng${message.author_id ? ` #${message.author_id}` : ""}`}
                      </span>
                      <span>{dateTime(message.created_at)}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap break-words leading-6 text-[var(--app-card-foreground)]">{message.body || "—"}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void sendReply();
            }}
            noValidate
            className="admin-card space-y-3 p-4 sm:p-5"
          >
            <label htmlFor="merchant-reply" className="text-xs font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]">
              Phản hồi thêm
            </label>
            <textarea
              id="merchant-reply"
              value={reply}
              onChange={(event) => {
                setReply(event.target.value);
                setReplyError(null);
              }}
              rows={3}
              className={`min-h-11 w-full rounded-lg border border-[var(--app-border)] px-3 py-2 text-sm text-[var(--app-card-foreground)] ${FOCUS}`}
            />
            {replyError ? (
              <p role="alert" className="text-xs text-[var(--app-danger)]">{replyError}</p>
            ) : null}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={replyBusy}
                className={`inline-flex min-h-11 items-center gap-2 rounded-lg bg-[var(--app-primary)] px-4 text-sm font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] disabled:opacity-60 ${FOCUS}`}
              >
                <Send className="h-4 w-4" aria-hidden="true" />
                {replyBusy ? "Đang gửi…" : "Gửi phản hồi"}
              </button>
            </div>
          </form>
        </>
      )}
    </section>
  );
}
