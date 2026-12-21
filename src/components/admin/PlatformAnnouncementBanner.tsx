"use client";

import Link from "next/link";
import { Megaphone, X } from "lucide-react";
import useAnnouncements from "@/features/admin/announcements/useAnnouncements";

export default function PlatformAnnouncementBanner() {
  const { announcements, isError, isPending, isRead, markRead } = useAnnouncements();

  if (isPending || isError) return null;

  const unread = announcements
    .filter((a) => !isRead(a.id))
    .sort((a, b) => {
      const ta = a.delivered_at ?? a.published_at ?? "";
      const tb = b.delivered_at ?? b.published_at ?? "";
      return tb.localeCompare(ta);
    });

  const current = unread[0];
  if (!current) return null;

  const read = () => markRead(current.id);

  return (
    <div
      role="status"
      className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] gap-x-2 px-4 py-2 border-b border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info)] lg:grid-cols-[auto_minmax(0,1fr)_auto_auto] lg:items-center"
    >
      <Megaphone aria-hidden="true" className="col-start-1 row-start-1 h-5 w-5" />
      <div className="col-start-2 row-start-1 min-w-0">
        <p className="flex min-w-0 items-baseline gap-1 font-semibold">
          <span className="truncate">{current.title?.trim() || "Thông báo nền tảng"}</span>
          {unread.length > 1 ? <span className="shrink-0">({unread.length})</span> : null}
        </p>
        {current.body?.trim() ? <p className="min-w-0 truncate text-sm">{current.body.trim()}</p> : null}
      </div>
      <Link
        href={`/admin/announcements#announcement-${current.id}`}
        onClick={read}
        className="col-start-2 row-start-2 inline-flex min-h-11 items-center underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-info-border)] focus-visible:ring-offset-2 lg:col-start-3 lg:row-start-1"
      >
        Xem chi tiết
      </Link>
      <button
        title="Đánh dấu đã đọc"
        type="button"
        aria-label="Đánh dấu đã đọc"
        onClick={read}
        className="col-start-3 row-start-1 inline-flex h-11 w-11 items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-info-border)] focus-visible:ring-offset-2 lg:col-start-4 lg:row-start-1"
      >
        <X aria-hidden="true" className="h-4 w-4" />
      </button>
    </div>
  );
}
