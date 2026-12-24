"use client";

import { useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { toast } from "sonner";
import { describeMutationError, getApiStatus } from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import { newIdempotencyKey } from "@/lib/superadmin/idempotency";
import {
  ErrorBlock,
  LoadingBlock,
  Modal,
  Notice,
  SA_BTN,
  SA_BTN_SECONDARY,
  SA_FOCUS,
  SA_MUTED,
} from "@/components/superadmin/ui";
import { formatAmount, formatBillingPeriod } from "../invoices/format";
import type { RenewPreview, SubscriptionRow } from "./types";

export default function RenewSubscriptionDialog({
  subscription,
  onClose,
  onDone,
}: {
  subscription: SubscriptionRow;
  onClose: () => void;
  onDone: () => void;
}) {
  const [staleNotice, setStaleNotice] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const busyRef = useRef(false);

  const previewQuery = useQuery({
    queryKey: ["superadmin", "subscriptions", subscription.id, "renew-preview"],
    queryFn: async () => {
      const response = await api.get(
        `${superadminEndpoint("subscriptions", subscription.id)}/renew-preview`,
      );
      const data = unwrapData<RenewPreview | null | undefined>(response.data);
      if (!data) throw new Error("Không đọc được bản xem trước gia hạn.");
      return { preview: data, idempotencyKey: newIdempotencyKey("renew") };
    },
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    staleTime: Infinity,
  });

  const preview = previewQuery.data?.preview ?? null;
  const loadingPreview = previewQuery.isFetching;
  const previewError = previewQuery.error;

  const submit = async () => {
    if (busyRef.current || busy || loadingPreview || !preview || !previewQuery.data?.idempotencyKey) return;
    const key = previewQuery.data.idempotencyKey;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    setStaleNotice(false);
    try {
      await api.post(`${superadminEndpoint("subscriptions", subscription.id)}/renew`, {
        idempotency_key: key,
        preview_token: preview.preview_token,
      });
      toast.success("Đã gia hạn đăng ký.");
      onDone();
    } catch (caught: unknown) {
      if (getApiStatus(caught) === 409) {
        setStaleNotice(true);
        await previewQuery.refetch();
      } else {
        const message = describeMutationError(caught, "Thao tác gia hạn thất bại.");
        setError(message);
        toast.error(message);
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  };

  const submitDisabled = busy || loadingPreview || Boolean(previewError) || !preview;
  const invoices = preview?.invoices ?? [];
  return (
    <Modal
      title="Gia hạn đăng ký"
      description={`Đăng ký #${subscription.id} · ${subscription.tenant?.name || "Chưa gắn cửa hàng"}`}
      onClose={onClose}
      busy={busy}
      wide
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!submitDisabled) void submit();
        }}
        className="space-y-4"
      >
        <p className={`text-sm ${SA_MUTED}`}>Gia hạn thêm một chu kỳ tính từ ngày hết hạn hiện tại.</p>

        {staleNotice ? (
          <Notice tone="warning" role="status" title="Bản xem trước đã thay đổi">
            Dữ liệu gia hạn vừa thay đổi nên bản xem trước đã được tải lại. Vui lòng kiểm tra lại rồi xác nhận lại thao tác gia hạn.
          </Notice>
        ) : null}

        {loadingPreview ? (
          <LoadingBlock label="Đang tải bản xem trước gia hạn…" />
        ) : previewError ? (
          <ErrorBlock
            error={previewError}
            title="Không tải được bản xem trước gia hạn"
            onRetry={() => void previewQuery.refetch()}
            retrying={loadingPreview}
          />
        ) : preview ? (
          <div className="space-y-3">
            <div role="region" aria-label="Tóm tắt bản xem trước gia hạn">
              <dl className="grid gap-3 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] p-3.5 text-sm sm:grid-cols-3">
                <div>
                  <dt className={`text-xs font-semibold uppercase tracking-wide ${SA_MUTED}`}>Chu kỳ thanh toán</dt>
                  <dd className="mt-1 font-semibold tabular-nums">
                    {formatBillingPeriod(preview.billing_start, preview.billing_end)}
                  </dd>
                </div>
                <div>
                  <dt className={`text-xs font-semibold uppercase tracking-wide ${SA_MUTED}`}>Số tiền</dt>
                  <dd className="mt-1 font-semibold tabular-nums">{formatAmount(preview.amount)}</dd>
                </div>
                <div>
                  <dt className={`text-xs font-semibold uppercase tracking-wide ${SA_MUTED}`}>Hóa đơn chờ thanh toán</dt>
                  <dd className="mt-1 font-semibold tabular-nums">
                    {invoices.length.toLocaleString("vi-VN")} hóa đơn
                  </dd>
                </div>
              </dl>
            </div>
            {invoices.length > 0 ? (
              <>
                <Notice tone="danger" role="alert" title="Cảnh báo hủy hóa đơn chờ thanh toán">
                  Khi xác nhận, các hóa đơn chờ thanh toán bên dưới sẽ bị hủy tự động vì kỳ thanh toán của chúng nằm trọn trong chu kỳ gia hạn mới. Các hóa đơn này không được thanh toán. Hành động này không thể hoàn tác.
                </Notice>
                <div
                  role="region"
                  aria-label="Danh sách hóa đơn chờ thanh toán sẽ bị hủy"
                  tabIndex={0}
                  className={`max-h-56 overflow-y-auto rounded-xl border border-[var(--sa-border)] ${SA_FOCUS}`}
                >
                  <table className="w-full min-w-[520px] border-collapse text-left text-sm">
                    <thead className="sticky top-0 bg-[var(--sa-panel-raised)]">
                      <tr>
                        <th scope="col" className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--sa-muted)]">Mã hóa đơn</th>
                        <th scope="col" className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--sa-muted)]">Số tiền</th>
                        <th scope="col" className="px-3 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--sa-muted)]">Kỳ thanh toán</th>
                      </tr>
                    </thead>
                    <tbody>
                      {invoices.map((invoice) => (
                        <tr key={invoice.id} className="border-t border-[var(--sa-border)]">
                          <td className="px-3 py-2 font-medium">{invoice.invoice_number || `#${invoice.id}`}</td>
                          <td className="px-3 py-2 tabular-nums">{formatAmount(invoice.amount)}</td>
                          <td className="px-3 py-2 tabular-nums">{formatBillingPeriod(invoice.billing_start, invoice.billing_end)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            ) : (
              <Notice tone="muted" role="status">
                Không có hóa đơn chờ thanh toán nào bị ảnh hưởng.
              </Notice>
            )}
          </div>
        ) : null}

        {error ? (
          <Notice tone="danger" role="alert">
            {error}
          </Notice>
        ) : null}

        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className={`${SA_BTN_SECONDARY} ${SA_FOCUS}`}>
            Hủy
          </button>
          <button type="submit" disabled={submitDisabled} className={`${SA_BTN} ${SA_FOCUS}`}>
            {busy ? <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" /> : null}
            Gia hạn
          </button>
        </div>
      </form>
    </Modal>
  );
}
