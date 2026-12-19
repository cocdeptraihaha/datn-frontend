"use client";

import Link from "next/link";
import { ArrowLeft, RefreshCw } from "lucide-react";
import SupportTicketMessages from "@/features/admin/support-tickets/SupportTicketMessages";
import SupportTicketReplyForm from "@/features/admin/support-tickets/SupportTicketReplyForm";
import useSupportTicketDetail from "@/features/admin/support-tickets/useSupportTicketDetail";
import { FOCUS, dateTime } from "@/features/admin/support-tickets/types";

export default function AdminSupportTicketDetailPage({
  params,
}: {
  params: Promise<{ ticketId: string }>;
}) {
  const detail = useSupportTicketDetail(params);

  if (!detail.loading && !detail.canView) {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold text-[var(--app-card-foreground)]">
          Chi tiết yêu cầu hỗ trợ
        </h1>
        <p
          role="alert"
          className="admin-card p-4 text-sm text-[var(--app-card-foreground)]"
        >
          Bạn không có quyền xem yêu cầu hỗ trợ (orders.view).
        </p>
      </section>
    );
  }

  return (
    <section className="mx-auto w-full max-w-3xl space-y-4">
      <Link
        href="/admin/support-tickets"
        className={`inline-flex min-h-11 items-center gap-1.5 text-sm font-medium text-[var(--app-muted-foreground)] hover:text-[var(--app-card-foreground)] ${FOCUS}`}
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Danh sách yêu cầu
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--app-card-foreground)]">
            {detail.ticket?.subject?.trim() ||
              (detail.query.isPending
                ? "Đang tải yêu cầu…"
                : "Chi tiết yêu cầu hỗ trợ")}
          </h1>
          {detail.ticket ? (
            <p className="mt-1 text-sm text-[var(--app-muted-foreground)]">
              Trạng thái: {detail.ticket.status || "open"} · Ưu tiên:{" "}
              {detail.ticket.priority || "normal"}
              {detail.ticket.category ? ` · ${detail.ticket.category}` : ""} ·
              Tạo: {dateTime(detail.ticket.created_at)}
            </p>
          ) : null}
        </div>
        <button
          type="button"
          onClick={() => void detail.query.refetch()}
          disabled={detail.query.isFetching}
          className={`inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] ${FOCUS}`}
        >
          <RefreshCw
            className={`h-4 w-4 ${detail.query.isFetching ? "animate-spin" : ""}`}
            aria-hidden="true"
          />{" "}
          Làm mới
        </button>
      </header>

      {detail.query.isPending ? (
        <p
          role="status"
          className="admin-card p-4 text-sm text-[var(--app-muted-foreground)]"
        >
          Đang tải chi tiết yêu cầu…
        </p>
      ) : detail.query.isError ? (
        <div
          role="alert"
          className="admin-card space-y-2 p-4 text-sm text-[var(--app-card-foreground)]"
        >
          <p>Không tải được yêu cầu hỗ trợ này.</p>
          <button
            type="button"
            onClick={() => void detail.query.refetch()}
            className={`inline-flex min-h-11 items-center rounded-lg px-2 font-semibold text-[var(--app-accent-foreground)] ${FOCUS}`}
          >
            Thử lại
          </button>
        </div>
      ) : !detail.ticket ? (
        <p className="admin-card p-4 text-sm text-[var(--app-muted-foreground)]">
          Không có dữ liệu yêu cầu.
        </p>
      ) : (
        <>
          <SupportTicketMessages ticket={detail.ticket} />
          <SupportTicketReplyForm
            reply={detail.reply}
            onReplyChange={(value) => {
              detail.setReply(value);
              detail.setReplyError(null);
            }}
            replyError={detail.replyError}
            replyBusy={detail.replyBusy}
            onSubmit={() => void detail.sendReply()}
          />
        </>
      )}
    </section>
  );
}
