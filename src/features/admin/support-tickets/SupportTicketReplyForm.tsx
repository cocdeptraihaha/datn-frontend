"use client";

import { Send } from "lucide-react";
import { FOCUS } from "./types";

export default function SupportTicketReplyForm({
  reply,
  onReplyChange,
  replyError,
  replyBusy,
  onSubmit,
}: {
  reply: string;
  onReplyChange: (value: string) => void;
  replyError: string | null;
  replyBusy: boolean;
  onSubmit: () => void;
}) {
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
      noValidate
      className="admin-card space-y-3 p-4 sm:p-5"
    >
      <label
        htmlFor="merchant-reply"
        className="text-xs font-semibold uppercase tracking-wide text-[var(--app-muted-foreground)]"
      >
        Phản hồi thêm
      </label>
      <textarea
        id="merchant-reply"
        value={reply}
        onChange={(event) => onReplyChange(event.target.value)}
        rows={3}
        className={`min-h-11 w-full rounded-lg border border-[var(--app-border)] px-3 py-2 text-sm text-[var(--app-card-foreground)] ${FOCUS}`}
      />
      {replyError ? (
        <p role="alert" className="text-xs text-[var(--app-danger)]">
          {replyError}
        </p>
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
  );
}
