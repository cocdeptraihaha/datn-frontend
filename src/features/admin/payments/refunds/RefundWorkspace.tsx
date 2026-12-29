"use client";

import Link from "next/link";
import { RefreshCw, RotateCcw } from "lucide-react";
import { EmptyState, PageHeader, SectionCard } from "@/components/admin/AdminUI";
import RefundActionDialog from "@/components/admin/RefundActionDialog";
import { TablePagination } from "@/components/admin/TablePagination";
import { useRefundList } from "./useRefundList";
import { useRefundActions } from "./useRefundActions";
import RefundRequestRow from "./RefundRequestRow";
import RefundRecipientDetails from "./RefundRecipientDetails";

export default function RefundWorkspace({
  tenantId,
  isOwner,
  refundId = null,
}: {
  tenantId: string;
  isOwner: boolean;
  refundId?: number | null;
}) {
  const list = useRefundList(tenantId, refundId);
  const actions = useRefundActions({ refetchList: list.query.refetch, tenantId });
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

      {refundId !== null ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-3 text-sm">
          <span className="font-semibold">Hồ sơ hoàn tiền #{refundId}</span>
          <Link href="/admin/payments/refunds" className="font-semibold text-[var(--app-primary)] underline">Xem toàn bộ danh sách</Link>
        </div>
      ) : null}

      {actions.actionError ? (
        <div
          role="alert"
          className="admin-card border-[var(--app-danger-border)] p-4 text-sm text-[var(--app-danger)]"
        >
          {actions.actionError}
        </div>
      ) : null}

      <SectionCard
        title={refundId === null ? "Danh sách yêu cầu hoàn tiền" : `Hồ sơ #${refundId}`}
        description={
          query.isError
            ? "Không tải được danh sách yêu cầu hoàn tiền"
            : `${Number(refundId !== null ? rows.length : meta.total ?? rows.length).toLocaleString("vi-VN")} yêu cầu`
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
            title={refundId === null ? "Chưa có yêu cầu hoàn tiền" : "Không tìm thấy hồ sơ hoàn tiền"}
            description={refundId === null ? "Yêu cầu đổi trả / hoàn tiền mới được theo dõi tại Đổi trả / Hoàn tiền; đây là danh sách hoàn tiền thủ công chưa gắn đổi trả." : "Hồ sơ không tồn tại trong cửa hàng hiện tại hoặc không còn khả dụng."}
          />
        ) : (
          <div className="divide-y divide-[var(--app-border)]">
            {rows.map((row, index) => (
              <div key={row.id ?? `refund-${index}`}>
              <RefundRequestRow
                row={row}
                tenantId={tenantId}
                isDetail={refundId !== null}
                isOwner={isOwner}
                busyId={actions.busyId}
                resendingId={actions.resendingId}
                onResend={(target) => void actions.resendRecipientLink(target)}
                onApprove={(target) => void actions.approve(target)}
                onAction={(kind, target) =>
                  actions.setActionTarget({ kind, row: target })
                }
              />
              {isOwner && refundId !== null && row.id === refundId &&
                row.is_cancellation_refund === true &&
                row.recipient_required === true && row.recipient_submitted === true &&
                ["pending", "requested", "approved"].includes(String(row.status).toLowerCase()) && (
                  <RefundRecipientDetails key={`${tenantId}:${refundId}:${row.status}`} tenantId={tenantId} refundId={refundId} status={row.status ?? ""} />
                )}
              </div>
            ))}
          </div>
        )}

        {refundId === null && pageInfo ? (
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
          tenantId={tenantId}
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
