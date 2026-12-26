"use client";

import OrderNumberLink from "@/components/admin/OrderNumberLink";
import { Wallet } from "lucide-react";
import { EmptyState, SectionCard } from "@/components/admin/AdminUI";
import { TablePagination } from "@/components/admin/TablePagination";
import { formatDateTime, formatMoney } from "@/lib/format";
import {
  differenceText,
  settlementStatusLabel,
  settlementStatusTone,
} from "./cod-settlement-utils";
import type { CodSettlementHistoryState } from "./useCodSettlementHistory";

type CodSettlementHistorySectionProps = {
  history: CodSettlementHistoryState;
};

export default function CodSettlementHistorySection({
  history,
}: CodSettlementHistorySectionProps) {
  const { query, rows, pageInfo, meta, setPage } = history;

  return (
    <SectionCard
      title="Lịch sử đối soát COD"
      description={
        query.isError
          ? "Không tải được lịch sử đối soát"
          : `${Number(meta.total ?? rows.length).toLocaleString("vi-VN")} đợt`
      }
      bodyClassName="p-0"
    >
      {query.isLoading ? (
        <p role="status" className="p-5 text-sm text-[var(--app-muted-foreground)]">
          Đang tải…
        </p>
      ) : query.isError ? (
        <div role="alert" className="p-5 text-sm text-[var(--app-danger)]">
          <p className="font-semibold">Không tải được lịch sử đối soát COD.</p>
          <p className="mt-1">
            {(query.error as { response?: { data?: { message?: string } } })
              ?.response?.data?.message ??
              "Lỗi kết nối hoặc bạn không có quyền xem dữ liệu này."}
          </p>
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="mt-3 min-h-10 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-card)] px-3 py-1.5 text-xs font-semibold text-[var(--app-danger)] hover:bg-[var(--app-danger-bg)]"
          >
            Thử lại
          </button>
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Wallet}
          title="Chưa có đợt đối soát COD"
          description="Các đợt đối soát đã ghi nhận sẽ xuất hiện tại đây."
        />
      ) : (
        <div className="divide-y divide-[var(--app-border)]">
          {rows.map((row) => (
            <article key={row.id} className="space-y-2 p-4 sm:p-5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-semibold text-[var(--app-card-foreground)]">
                      Đợt #{row.id}
                    </span>
                    <span
                      className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${settlementStatusTone(row.status)}`}
                    >
                      {settlementStatusLabel(row.status)}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--app-muted-foreground)]">
                    {row.reference
                      ? `Mã chứng từ: ${row.reference}`
                      : "Không có mã chứng từ"}
                    {row.created_at ? ` · ${formatDateTime(row.created_at)}` : ""}
                  </p>
                  {row.note ? (
                    <p className="text-xs text-[var(--app-muted-foreground)]">
                      {row.note}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs sm:justify-end">
                  <span>Dự kiến: {formatMoney(row.expected_dong)}</span>
                  <span>Thực nhận: {formatMoney(row.received_dong)}</span>
                  <span
                    className={`font-semibold ${
                      row.difference_dong === 0
                        ? "text-[var(--app-success)]"
                        : "text-[var(--app-warning)]"
                    }`}
                  >
                    Chênh lệch: {differenceText(row.difference_dong)}
                  </span>
                </div>
              </div>

              {Array.isArray(row.items) && row.items.length > 0 ? (
                <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {row.items.map((item, index) => (
                    <li
                      key={item.id ?? `${item.order_id ?? "item"}-${index}`}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-muted)] px-3 py-1.5 text-xs"
                    >
                      <span className="font-medium text-[var(--app-card-foreground)]">
                        <OrderNumberLink orderId={item.order_id} orderNumber={item.order_number} fallback="Đơn" />
                      </span>
                      <span className="text-[var(--app-muted-foreground)]">
                        Dự kiến {formatMoney(item.expected_dong ?? 0)} · Khớp{" "}
                        {formatMoney(item.matched_dong ?? 0)}
                        {Number(item.difference_dong ?? 0) !== 0
                          ? ` · Lệch ${differenceText(Number(item.difference_dong ?? 0))}`
                          : ""}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </article>
          ))}
        </div>
      )}

      {pageInfo ? (
        <TablePagination
          page={pageInfo.page}
          lastPage={pageInfo.lastPage}
          total={pageInfo.total}
          perPage={pageInfo.perPage}
          itemLabel="đợt"
          busy={query.isFetching}
          onPageChange={setPage}
        />
      ) : null}
    </SectionCard>
  );
}
