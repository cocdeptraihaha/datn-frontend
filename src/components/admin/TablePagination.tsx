"use client";

import { Loader2 } from "lucide-react";
import { PaginationControls } from "@/components/ui/PaginationControls";

export interface TablePaginationProps {
  page: number;
  lastPage: number;
  total: number;
  perPage: number;
  itemLabel: string;
  label?: string;
  busy?: boolean;
  onPageChange: (page: number) => void;
}

export function TablePagination({
  page, lastPage, total, perPage, itemLabel, label, busy = false, onPageChange,
}: TablePaginationProps) {
  const first = total === 0 ? 0 : (page - 1) * perPage + 1;
  const last = perPage > 0 ? Math.min(page * perPage, total) : total;

  return (
    <div className="flex min-w-0 flex-col gap-3 border-t border-[var(--app-border)] px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-[var(--app-muted-foreground)]">
        {total === 0
          ? `Không có ${itemLabel} nào`
          : `Hiển thị ${first}–${last} trong ${total} ${itemLabel}`}
        {busy && <Loader2 className="ml-2 inline h-3.5 w-3.5 motion-safe:animate-spin" aria-label="Đang tải" />}
      </p>
      <PaginationControls
        page={page} lastPage={lastPage} onPageChange={onPageChange} busy={busy}
        label={label ?? `Phân trang ${itemLabel}`} className="w-full sm:w-[28rem]"
      />
    </div>
  );
}
