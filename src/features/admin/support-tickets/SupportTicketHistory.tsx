"use client";

import Link from "next/link";
import {
  FOCUS,
  PRIORITY_LABEL,
  STATUS_LABEL,
  dateTime,
  type Ticket,
} from "./types";

export default function SupportTicketHistory({
  isPending,
  isError,
  onRetry,
  tickets,
}: {
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  tickets: Ticket[];
}) {
  return (
    <div className="admin-card overflow-hidden">
      <div className="border-b border-[var(--app-border)] px-4 py-3">
        <h2 className="text-base font-semibold text-[var(--app-card-foreground)]">
          Lịch sử yêu cầu
        </h2>
      </div>
      {isPending ? (
        <p role="status" className="p-4 text-sm text-[var(--app-muted-foreground)]">
          Đang tải yêu cầu hỗ trợ…
        </p>
      ) : isError ? (
        <div
          role="alert"
          className="space-y-2 p-4 text-sm text-[var(--app-card-foreground)]"
        >
          <p>Không tải được danh sách yêu cầu hỗ trợ.</p>
          <button
            type="button"
            onClick={onRetry}
            className={`inline-flex min-h-11 items-center rounded-lg px-2 font-semibold text-[var(--app-accent-foreground)] ${FOCUS}`}
          >
            Thử lại
          </button>
        </div>
      ) : tickets.length === 0 ? (
        <p className="p-4 text-sm text-[var(--app-muted-foreground)]">
          Chưa có yêu cầu hỗ trợ nào.
        </p>
      ) : (
        <ul className="divide-y divide-[var(--app-border)]">
          {tickets.map((ticket) => (
            <li key={String(ticket.id)} className="px-4 py-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link
                    href={`/admin/support-tickets/${encodeURIComponent(String(ticket.id))}`}
                    className={`block break-words text-sm font-semibold text-[var(--app-accent-foreground)] hover:underline ${FOCUS}`}
                  >
                    {ticket.subject?.trim() || `Ticket #${ticket.id}`}
                  </Link>
                  <p className="mt-0.5 text-xs text-[var(--app-muted-foreground)]">
                    {ticket.category ? `${ticket.category} · ` : ""}
                    {ticket.messages?.length ?? 0} tin nhắn · Cập nhật:{" "}
                    {dateTime(ticket.last_reply_at || ticket.created_at)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="rounded-full border border-[var(--app-border)] px-2 py-0.5 font-medium text-[var(--app-muted-foreground)]">
                    {STATUS_LABEL[ticket.status || "open"] ||
                      ticket.status ||
                      "open"}
                  </span>
                  <span className="rounded-full border border-[var(--app-border)] px-2 py-0.5 font-medium text-[var(--app-muted-foreground)]">
                    {PRIORITY_LABEL[ticket.priority || "normal"] ||
                      ticket.priority ||
                      "normal"}
                  </span>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
