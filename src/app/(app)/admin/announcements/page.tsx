"use client";

import { useQuery } from "@tanstack/react-query";
import { Megaphone, RefreshCw } from "lucide-react";
import api from "@/lib/api";
import { unwrapList } from "@/lib/apiEnvelope";

const FOCUS =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--app-canvas)]";

type Announcement = {
  id: string | number;
  title?: string | null;
  body?: string | null;
  channel?: string | null;
  simulated?: boolean | null;
  published_at?: string | null;
  delivered_at?: string | null;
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

export default function AdminAnnouncementsPage() {
  const query = useQuery({
    queryKey: ["admin", "announcements"],
    queryFn: async () => unwrapList<Announcement>((await api.get("/admin/announcements")).data),
  });

  const announcements = query.data ?? [];

  return (
    <section className="space-y-4" aria-labelledby="platform-announcements-title">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 id="platform-announcements-title" className="flex items-center gap-2 text-2xl font-semibold text-[var(--app-card-foreground)]">
            <Megaphone className="h-6 w-6 text-[var(--app-accent-foreground)]" aria-hidden="true" /> Thông báo nền tảng
          </h1>
          <p className="mt-1 text-sm text-[var(--app-muted-foreground)]">
            Thông báo đã phát bởi đội ngũ Tenantify dành cho cửa hàng của bạn.
          </p>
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
        <p role="status" className="admin-card p-4 text-sm text-[var(--app-muted-foreground)]">Đang tải thông báo…</p>
      ) : query.isError ? (
        <div role="alert" className="admin-card space-y-2 p-4 text-sm text-[var(--app-card-foreground)]">
          <p>Không tải được thông báo nền tảng.</p>
          <button type="button" onClick={() => void query.refetch()} className={`inline-flex min-h-11 items-center rounded-lg px-2 font-semibold text-[var(--app-accent-foreground)] ${FOCUS}`}>
            Thử lại
          </button>
        </div>
      ) : announcements.length === 0 ? (
        <p className="admin-card p-4 text-sm text-[var(--app-muted-foreground)]">Chưa có thông báo nào từ nền tảng.</p>
      ) : (
        <ul className="space-y-3">
          {announcements.map((announcement) => (
            <li key={String(announcement.id)} className="admin-card p-4 sm:p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <h2 className="break-words text-base font-semibold text-[var(--app-card-foreground)]">
                  {announcement.title?.trim() || `Thông báo #${announcement.id}`}
                </h2>
                <span className="rounded-full border border-[var(--app-border)] px-2 py-0.5 text-xs font-medium text-[var(--app-muted-foreground)]">
                  {announcement.channel === "email_simulated" ? "Email (mô phỏng)" : "Trong ứng dụng"}
                </span>
              </div>
              <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-[var(--app-card-foreground)]">
                {announcement.body || "—"}
              </p>
              <p className="mt-3 text-xs text-[var(--app-muted-foreground)]">
                Phát: {dateTime(announcement.published_at)} · Giao: {dateTime(announcement.delivered_at)}
                {announcement.simulated ? " · Kênh mô phỏng" : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
