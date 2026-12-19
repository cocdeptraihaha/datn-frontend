"use client";

import { useQuery } from "@tanstack/react-query";
import { QrCode } from "lucide-react";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { isApiUnavailable } from "@/lib/superadmin/api";
import { superadminEndpoint } from "@/lib/superadmin/contract";
import {
  ApiUnavailableBlock,
  EmptyBlock,
  ErrorBlock,
  LoadingBlock,
  Modal,
  Notice,
  SA_MUTED,
} from "@/components/superadmin/ui";
import { cn } from "@/lib/utils";
import { formatAmount, formatDateTime } from "./format";
import type { InvoiceRow, PaymentInstructionPayload } from "./types";

export default function PaymentInstructionDialog({
  invoice,
  onClose,
}: {
  invoice: InvoiceRow;
  onClose: () => void;
}) {
  const instructionQuery = useQuery({
    queryKey: ["superadmin", "invoices", "payment-instructions", String(invoice.id)],
    queryFn: async () =>
      unwrapData<PaymentInstructionPayload | null>(
        (await api.get(`${superadminEndpoint("invoices", invoice.id)}/payment-instructions`)).data,
      ) ?? null,
    retry: false,
  });
  const instructionError = (
    instructionQuery.error as {
      response?: { status?: number; data?: { code?: string; message?: string } };
    } | null
  )?.response;

  return (
    <Modal
      title={`Hướng dẫn thanh toán ${invoice.invoice_number || `#${invoice.id}`}`}
      description="Hướng dẫn chuyển khoản VietQR sandbox do backend cung cấp; không gọi cổng thanh toán thật."
      onClose={onClose}
      wide
    >
      {instructionQuery.isLoading ? (
        <LoadingBlock label="Đang tải hướng dẫn thanh toán…" />
      ) : instructionQuery.isError ? (
        instructionError?.status === 503 ||
        instructionError?.data?.code === "payment_instructions_unconfigured" ||
        instructionError?.status === 422 ? (
          <Notice tone="warning" title="Chưa có hướng dẫn thanh toán">
            {instructionError?.data?.message ||
              "Backend chưa cấu hình tài khoản ngân hàng sandbox hoặc hóa đơn không còn chờ thanh toán."}
          </Notice>
        ) : isApiUnavailable(instructionQuery.error) ? (
          <ApiUnavailableBlock
            endpoint={`GET /superadmin/invoices/${invoice.id}/payment-instructions`}
            onRetry={() => void instructionQuery.refetch()}
            retrying={instructionQuery.isFetching}
          />
        ) : (
          <ErrorBlock
            error={instructionQuery.error}
            onRetry={() => void instructionQuery.refetch()}
            retrying={instructionQuery.isFetching}
          />
        )
      ) : !instructionQuery.data ? (
        <EmptyBlock>Không có dữ liệu hướng dẫn thanh toán.</EmptyBlock>
      ) : (
        <div className="space-y-4">
          <Notice tone="warning" title="Môi trường sandbox">
            Chỉ mô phỏng thanh toán; không chuyển tiền thật. Hóa đơn chỉ được ghi nhận khi backend xác thực đúng số tiền và nội dung qua webhook sandbox.
          </Notice>
          <div className="grid gap-4 md:grid-cols-[180px_1fr]">
            {instructionQuery.data.qr_url ? (
              <div className="flex flex-col items-center gap-2 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={instructionQuery.data.qr_url}
                  alt="Mã VietQR sandbox cho hóa đơn"
                  width={160}
                  height={160}
                  loading="lazy"
                  className="h-40 w-40 object-contain"
                />
                <p className={cn("text-center text-[11px]", SA_MUTED)}>VietQR sandbox</p>
              </div>
            ) : null}
            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              <div>
                <dt className={cn("text-xs", SA_MUTED)}>Số tiền</dt>
                <dd className="mt-0.5 font-semibold tabular-nums">{formatAmount(instructionQuery.data.amount)}</dd>
              </div>
              <div>
                <dt className={cn("text-xs", SA_MUTED)}>Mã tham chiếu</dt>
                <dd className="mt-0.5 break-all font-mono text-xs font-semibold">{instructionQuery.data.reference || "—"}</dd>
              </div>
              <div>
                <dt className={cn("text-xs", SA_MUTED)}>Nội dung chuyển khoản</dt>
                <dd className="mt-0.5 break-all font-mono text-xs font-semibold">{instructionQuery.data.transfer_content || instructionQuery.data.reference || "—"}</dd>
              </div>
              <div>
                <dt className={cn("text-xs", SA_MUTED)}>Hạn thanh toán</dt>
                <dd className="mt-0.5">{formatDateTime(instructionQuery.data.expires_at)}</dd>
              </div>
              <div>
                <dt className={cn("text-xs", SA_MUTED)}>Ngân hàng</dt>
                <dd className="mt-0.5">
                  {instructionQuery.data.bank?.bank_name || instructionQuery.data.bank?.bank_bin || "—"}
                  {instructionQuery.data.bank?.bank_name && instructionQuery.data.bank?.bank_bin
                    ? ` (${instructionQuery.data.bank.bank_bin})`
                    : ""}
                </dd>
              </div>
              <div>
                <dt className={cn("text-xs", SA_MUTED)}>Số tài khoản</dt>
                <dd className="mt-0.5 break-all font-mono text-xs font-semibold">{instructionQuery.data.bank?.account_number || "—"}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className={cn("text-xs", SA_MUTED)}>Chủ tài khoản</dt>
                <dd className="mt-0.5">{instructionQuery.data.bank?.account_holder || "—"}</dd>
              </div>
            </dl>
          </div>
          {instructionQuery.data.note ? (
            <p className={cn("flex items-start gap-2 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-3 py-2 text-xs", SA_MUTED)}>
              <QrCode className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              {instructionQuery.data.note}
            </p>
          ) : null}
        </div>
      )}
    </Modal>
  );
}
