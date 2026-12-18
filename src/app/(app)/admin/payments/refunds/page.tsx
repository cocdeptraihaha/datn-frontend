"use client";

import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2, RefreshCw, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { EmptyState, PageHeader, SectionCard } from "@/components/admin/AdminUI";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import RefundActionDialog, {
  type RefundActionKind,
} from "@/components/admin/RefundActionDialog";
import { TablePagination } from "@/components/admin/TablePagination";
import api from "@/lib/api";
import { unwrapList, unwrapMeta, unwrapMessage } from "@/lib/apiEnvelope";
import { adminPageInfo, type AdminPageInfo } from "@/lib/queries";
import { formatDateTime, formatMoney } from "@/lib/format";
import {
  getApiErrorMessage,
  refundAmountDong,
  refundStatusLabel,
  type OrderRefundRow,
} from "@/components/admin/paymentOperations";

type ActionTarget = { kind: RefundActionKind; row: OrderRefundRow };

const statusTone = (status: string | undefined) => {
  const normalized = String(status ?? "").toLowerCase();
  if (normalized === "rejected") {
    return "border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] text-[var(--app-danger)]";
  }
  if (["confirmed", "refunded", "completed"].includes(normalized)) {
    return "border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success)]";
  }
  if (normalized === "approved") {
    return "border-[var(--app-info-border)] bg-[var(--app-info-bg)] text-[var(--app-info)]";
  }
  return "border-[var(--app-warning-border)] bg-[var(--app-warning-bg)] text-[var(--app-warning)]";
};

const actionButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-[var(--app-border)] bg-[var(--app-card)] px-3 py-2 text-xs font-semibold text-[var(--app-card-foreground)] transition-colors hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";

const primaryButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg bg-[var(--app-primary)] px-3 py-2 text-xs font-semibold text-[var(--app-primary-foreground)] shadow-sm transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";

const dangerButtonClass =
  "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-bg)] px-3 py-2 text-xs font-semibold text-[var(--app-danger)] transition-colors hover:border-[var(--app-danger)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:cursor-not-allowed disabled:opacity-50";

export default function AdminRefundsPage() {
  const { can, loading: accessLoading, tenantId, role } = useAdminAccess();

  const canView = can("orders.view");

  if (!accessLoading && !canView) {
    return (
      <div className="space-y-5">
        <PageHeader
          title="Hoàn tiền"
          description="Bạn không có quyền xem yêu cầu hoàn tiền."
        />
      </div>
    );
  }

  if (!tenantId) {
    return (
      <div className="space-y-5">
        <PageHeader title="Hoàn tiền" description="Chưa chọn cửa hàng." />
      </div>
    );
  }

  return (
    <RefundTenantScope key={tenantId} tenantId={tenantId} isOwner={role === "owner"} />
  );
}

function RefundTenantScope({
  tenantId,
  isOwner,
}: {
  tenantId: string;
  isOwner: boolean;
}) {
  const [page, setPage] = useState(1);
  const [actionTarget, setActionTarget] = useState<ActionTarget | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["admin", "refunds", tenantId, page],
    queryFn: async ({ signal }) =>
      (
        await api.get("/admin/refunds", {
          params: { page },
          signal,
          headers: { "X-Tenant-Id": tenantId },
        })
      ).data,
    retry: false,
  });

  useEffect(() => {
    if (query.isError) {
      console.error("[admin-refunds] load error", query.error);
    }
  }, [query.isError, query.error]);

  const rows = unwrapList<OrderRefundRow>(query.data);
  const pageInfo: AdminPageInfo | null = adminPageInfo(query.data);
  const meta = unwrapMeta(query.data);

  const approve = async (row: OrderRefundRow) => {
    if (typeof row.id !== "number" || busyId !== null) return;
    setBusyId(row.id);
    setActionError(null);
    try {
      const response = await api.post(`/admin/refunds/${row.id}/approve`);
      toast.success(unwrapMessage(response.data) || "Đã duyệt yêu cầu hoàn tiền.");
      await query.refetch();
    } catch (error: unknown) {
      console.error("[admin-refunds] approve error", error);
      const message = getApiErrorMessage(error, "Không thể duyệt yêu cầu hoàn tiền.");
      setActionError(message);
      toast.error(message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Hoàn tiền"
        description="Yêu cầu hoàn tiền một phần hoặc toàn bộ. Chủ cửa hàng duyệt, từ chối và xác nhận chứng từ hoàn thực tế."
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

      {actionError ? (
        <div
          role="alert"
          className="admin-card border-[var(--app-danger-border)] p-4 text-sm text-[var(--app-danger)]"
        >
          {actionError}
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
              {(query.error as { response?: { data?: { message?: string } } })?.response?.data
                ?.message ?? "Lỗi kết nối hoặc bạn không có quyền xem dữ liệu này."}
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
            description="Yêu cầu hoàn tiền được tạo từ trang chi tiết đơn hàng đã thanh toán."
          />
        ) : (
          <div className="divide-y divide-[var(--app-border)]">
            {rows.map((row, index) => {
              const status = String(row.status ?? "").toLowerCase();
              const pending = status === "pending" || status === "requested";
              const approved = status === "approved";
              const busy = busyId === row.id;
              return (
                <article
                  key={row.id ?? `refund-${index}`}
                  data-testid={row.id ? `refund-row-${row.id}` : undefined}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between sm:gap-4 sm:p-5"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold tabular-nums text-[var(--app-card-foreground)]">
                        {formatMoney(refundAmountDong(row))}
                      </span>
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${statusTone(row.status)}`}
                      >
                        {refundStatusLabel(row.status)}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--app-muted-foreground)]">
                      {row.order_number
                        ? `Đơn ${row.order_number}`
                        : row.order_id
                          ? `Đơn #${row.order_id}`
                          : "Không gắn đơn"}
                      {row.return_id ? ` · Trả hàng #${row.return_id}` : ""}
                      {row.created_at ? ` · ${formatDateTime(row.created_at)}` : ""}
                    </p>
                    {row.reason ? (
                      <p className="text-sm text-[var(--app-card-foreground)]">{row.reason}</p>
                    ) : null}
                    {row.reference ? (
                      <p className="text-xs text-[var(--app-muted-foreground)]">
                        Mã chứng từ: <span className="font-mono">{row.reference}</span>
                      </p>
                    ) : null}
                    {row.proof_note ? (
                      <p className="text-xs text-[var(--app-muted-foreground)]">
                        Chứng từ: {row.proof_note}
                      </p>
                    ) : null}
                    {row.rejection_reason ? (
                      <p className="text-xs text-[var(--app-danger)]">
                        Lý do từ chối: {row.rejection_reason}
                      </p>
                    ) : null}
                  </div>

                  {isOwner && (pending || approved) ? (
                    <div className="flex flex-wrap gap-2 sm:justify-end">
                      {pending ? (
                        <>
                          <button
                            type="button"
                            onClick={() => void approve(row)}
                            disabled={busyId !== null}
                            className={primaryButtonClass}
                          >
                            {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                            {busy ? "Đang duyệt…" : "Duyệt"}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setActionTarget({ kind: "reject", row })
                            }
                            disabled={busyId !== null}
                            className={dangerButtonClass}
                          >
                            Từ chối
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => setActionTarget({ kind: "confirm", row })}
                            disabled={busyId !== null}
                            className={actionButtonClass}
                          >
                            Xác nhận đã hoàn
                          </button>
                          <button
                            type="button"
                            onClick={() => setActionTarget({ kind: "reject", row })}
                            disabled={busyId !== null}
                            className={dangerButtonClass}
                          >
                            Từ chối
                          </button>
                        </>
                      )}
                    </div>
                  ) : null}
                </article>
              );
            })}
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

      {actionTarget ? (
        <RefundActionDialog
          kind={actionTarget.kind}
          refund={actionTarget.row}
          onClose={() => setActionTarget(null)}
          onSuccess={async () => {
            await query.refetch();
          }}
        />
      ) : null}
    </div>
  );
}
