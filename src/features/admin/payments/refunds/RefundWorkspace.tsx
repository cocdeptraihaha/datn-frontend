"use client";

import { RefreshCw, RotateCcw } from "lucide-react";
import { EmptyState, PageHeader, SectionCard } from "@/components/admin/AdminUI";
import RefundActionDialog from "@/components/admin/RefundActionDialog";
import { TablePagination } from "@/components/admin/TablePagination";
import { useRefundList } from "./useRefundList";
import { useRefundActions } from "./useRefundActions";
import RefundRequestRow from "./RefundRequestRow";

export default function RefundWorkspace({
  tenantId,
  isOwner,
}: {
  tenantId: string;
  isOwner: boolean;
}) {
  const list = useRefundList(tenantId);
  const actions = useRefundActions({ refetchList: list.query.refetch });
  const { query, rows, pageInfo, meta, setPage } = list;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Hoàn tiền"
        description="Hoàn tiền thủ công (chưa gắn đổi trả) do chủ cửa hàng duyệt, từ chối và xác nhận chứng từ. Yêu cầu đổi trả / hoàn tiền mới được xử lý tại Đổi trả / Hoàn tiền."
        actions={
          <button
            type="button"
            onClick={() => void query.refetch()}
            disabled={query.isFetching}
            className="flex min-h-10 items-center gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] px-4 py-2 text-sm font-semibold text-[var(--app-card-foreground)] shadow-sm transition-colors hover:bg-[var(--app-muted)] disabled:opacity-50"
          >
            <RefreshCw
              className={`h-4 w-4 ${query.isFetching ? "animate-spin text-[var(--app-accent-foreground)]" : ""}`}
            />
            Làm mới
          </button>
        }
      />

      {actions.actionError ? (
        <div
          role="alert"
          className="admin-card border-[var(--app-danger-border)] p-4 text-sm text-[var(--app-danger)]"
        >
          {actions.actionError}
        </div>
      ) : null}

      <SectionCard
        title="Danh sách yêu cầu hoàn tiền"
        description={
          query.isError
            ? "Không tải được danh sách yêu cầu hoàn tiền"
            : `${Number(meta.total ?? rows.length).toLocaleString("vi-VN")} yêu cầu`
        }
        bodyClassName="p-0"
      >
        {query.isLoading ? (
          <p role="status" className="p-5 text-sm text-[var(--app-muted-foreground)]">
            Đang tải…
          </p>
        ) : query.isError ? (
          <div role="alert" className="p-5 text-sm text-[var(--app-danger)]">
            <p className="font-semibold">Không tải được danh sách yêu cầu hoàn tiền.</p>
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
            icon={RotateCcw}
            title="Chưa có yêu cầu hoàn tiền"
            description="Yêu cầu đổi trả / hoàn tiền mới được theo dõi tại Đổi trả / Hoàn tiền; đây là danh sách hoàn tiền thủ công chưa gắn đổi trả."
          />
        ) : (
          <div className="divide-y divide-[var(--app-border)]">
            {rows.map((row, index) => (
              <RefundRequestRow
                key={row.id ?? `refund-${index}`}
                row={row}
                isOwner={isOwner}
                busyId={actions.busyId}
                onApprove={(target) => void actions.approve(target)}
                onAction={(kind, target) =>
                  actions.setActionTarget({ kind, row: target })
                }
              />
            ))}
          </div>
        )}

        {pageInfo ? (
          <TablePagination
            page={pageInfo.page}
            lastPage={pageInfo.lastPage}
            total={pageInfo.total}
            perPage={pageInfo.perPage}
            itemLabel="yêu cầu"
            busy={query.isFetching}
            onPageChange={setPage}
          />
        ) : null}
      </SectionCard>

      {actions.actionTarget ? (
        <RefundActionDialog
          kind={actions.actionTarget.kind}
          refund={actions.actionTarget.row}
          onClose={actions.closeAction}
          onSuccess={async () => {
            await query.refetch();
          }}
        />
      ) : null}
    </div>
  );
}
