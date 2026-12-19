"use client";

import { MessageSquare } from "lucide-react";
import { dateTime, type TicketDetail } from "./types";

export default function SupportTicketMessages({
  ticket,
}: {
  ticket: TicketDetail;
}) {
  return (
    <div
      className="admin-card space-y-2 p-4 sm:p-5"
      aria-label="Trao đổi yêu cầu hỗ trợ"
    >
      <h2 className="flex items-center gap-2 text-base font-semibold text-[var(--app-card-foreground)]">
        <MessageSquare
          className="h-4 w-4 text-[var(--app-accent-foreground)]"
          aria-hidden="true"
        />{" "}
        Trao đổi
      </h2>
      {(ticket.messages ?? []).length === 0 ? (
        <p className="text-sm text-[var(--app-muted-foreground)]">
          Chưa có trao đổi nào.
        </p>
      ) : (
        <ul className="space-y-2">
          {(ticket.messages ?? []).map((message, index) => (
            <li
              key={message.id ?? index}
              className="rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)] p-3 text-sm"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--app-muted-foreground)]">
                <span className="font-semibold text-[var(--app-card-foreground)]">
                  {message.author_type === "platform"
                    ? `Nền tảng${message.author_id ? ` #${message.author_id}` : ""}`
                    : `Cửa hàng${message.author_id ? ` #${message.author_id}` : ""}`}
                </span>
                <span>{dateTime(message.created_at)}</span>
              </div>
              <p className="mt-1 whitespace-pre-wrap break-words leading-6 text-[var(--app-card-foreground)]">
                {message.body || "—"}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
