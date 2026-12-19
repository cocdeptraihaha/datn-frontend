"use client";

import { Megaphone, RefreshCw } from "lucide-react";
import AnnouncementsList from "@/features/admin/announcements/AnnouncementsList";
import useAnnouncements from "@/features/admin/announcements/useAnnouncements";
import { FOCUS } from "@/features/admin/announcements/types";

export default function AdminAnnouncementsPage() {
  const {
    announcements,
    isPending,
    isError,
    isFetching,
    refetch,
  } = useAnnouncements();

  return (
    <section
      className="space-y-4"
      aria-labelledby="platform-announcements-title"
    >
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1
            id="platform-announcements-title"
            className="flex items-center gap-2 text-2xl font-semibold text-[var(--app-card-foreground)]"
          >
            <Megaphone
              className="h-6 w-6 text-[var(--app-accent-foreground)]"
              aria-hidden="true"
            />{" "}
            Thông báo nền tảng
          </h1>
          <p className="mt-1 text-sm text-[var(--app-muted-foreground)]">
            Thông báo đã phát bởi đội ngũ Tenantify dành cho cửa hàng của bạn.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className={`inline-flex min-h-11 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 text-sm font-medium text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] ${FOCUS}`}
        >
          <RefreshCw
            className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`}
            aria-hidden="true"
          />{" "}
          Làm mới
        </button>
      </header>

      <AnnouncementsList
        isPending={isPending}
        isError={isError}
        onRetry={() => void refetch()}
        announcements={announcements}
      />
    </section>
  );
}
