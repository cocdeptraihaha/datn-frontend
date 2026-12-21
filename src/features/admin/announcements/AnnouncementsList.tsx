"use client";

import { dateTime, FOCUS, type Announcement } from "./types";

export default function AnnouncementsList({
  isPending,
  isError,
  onRetry,
  announcements,
}: {
  isPending: boolean;
  isError: boolean;
  onRetry: () => void;
  announcements: Announcement[];
}) {
  if (isPending) {
    return (
      <p
        role="status"
        className="admin-card p-4 text-sm text-[var(--app-muted-foreground)]"
      >
        Đang tải thông báo…
      </p>
    );
  }

  if (isError) {
    return (
      <div
        role="alert"
        className="admin-card space-y-2 p-4 text-sm text-[var(--app-card-foreground)]"
      >
        <p>Không tải được thông báo nền tảng.</p>
        <button
          type="button"
          onClick={onRetry}
          className={`inline-flex min-h-11 items-center rounded-lg px-2 font-semibold text-[var(--app-accent-foreground)] ${FOCUS}`}
        >
          Thử lại
        </button>
      </div>
    );
  }

  if (announcements.length === 0) {
    return (
      <p className="admin-card p-4 text-sm text-[var(--app-muted-foreground)]">
        Chưa có thông báo nào từ nền tảng.
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {announcements.map((announcement) => (
        <li key={String(announcement.id)} id={`announcement-${announcement.id}`} className="admin-card p-4 sm:p-5 scroll-mt-28 [&:target]:ring-2 [&:target]:ring-[var(--app-primary)]">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <h2 className="break-words text-base font-semibold text-[var(--app-card-foreground)]">
              {announcement.title?.trim() || `Thông báo #${announcement.id}`}
            </h2>
            <span className="rounded-full border border-[var(--app-border)] px-2 py-0.5 text-xs font-medium text-[var(--app-muted-foreground)]">
              {announcement.channel === "email_simulated"
                ? "Email (mô phỏng)"
                : "Trong ứng dụng"}
            </span>
          </div>
          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[var(--app-card-foreground)]">
            {announcement.body || "—"}
          </p>
          <p className="mt-3 text-xs text-[var(--app-muted-foreground)]">
            Phát: {dateTime(announcement.published_at)} · Giao:{" "}
            {dateTime(announcement.delivered_at)}
            {announcement.simulated ? " · Kênh mô phỏng" : ""}
          </p>
        </li>
      ))}
    </ul>
  );
}
