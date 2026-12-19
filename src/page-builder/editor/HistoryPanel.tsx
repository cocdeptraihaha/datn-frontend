"use client";

import VersionHistory from "@/page-builder/editor/VersionHistory";
import type { SitePageVersion } from "@/page-builder/types";

type HistoryPanelProps = {
  open: boolean;
  versions: SitePageVersion[];
  loading: boolean;
  error: string | null;
  publishedVersion?: number | null;
  restoringVersion: number | null;
  onRestore: (version: number) => void;
  onRefresh: () => void;
  onClose: () => void;
};

export default function HistoryPanel({
  open,
  versions,
  loading,
  error,
  publishedVersion,
  restoringVersion,
  onRestore,
  onRefresh,
  onClose,
}: HistoryPanelProps) {
  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Lịch sử xuất bản"
      className="fixed inset-0 z-[80] overflow-y-auto bg-[var(--app-overlay)] p-3 sm:p-6"
    >
      <div className="mx-auto w-full max-w-2xl">
        <VersionHistory
          versions={versions}
          loading={loading}
          error={error}
          publishedVersion={publishedVersion}
          restoringVersion={restoringVersion}
          onRestore={onRestore}
          onRefresh={onRefresh}
          onClose={onClose}
        />
      </div>
    </div>
  );
}
