"use client";

import Image from "next/image";
import { FlaskConical, Loader2 } from "lucide-react";
import { PaymentExpiryCountdown } from "@/components/storefront/PaymentExpiryCountdown";
import { usePaymentCopy } from "./usePaymentCopy";
import type { SepayBankHubStatus, SimulationState } from "./types";

const vndFormatter = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

function formatVnd(amount: number) {
  return vndFormatter.format(amount);
}

type PendingPaymentPanelProps = {
  data: SepayBankHubStatus;
  onExpire: () => void;
  simulationState: SimulationState | null;
  canSimulate: boolean;
  simulatePending: boolean;
  simulateSuccess: boolean;
  onSimulate: () => void;
};

export default function PendingPaymentPanel({
  data,
  onExpire,
  simulationState,
  canSimulate,
  simulatePending,
  simulateSuccess,
  onSimulate,
}: PendingPaymentPanelProps) {
  const { copyState, handleCopy } = usePaymentCopy();
  const simulationWaiting =
    simulationState === "requested" || simulationState === "accepted";
  const simulationUncertain = simulationState === "uncertain";
  const showSimulationPanel = canSimulate || simulationState !== null;
  const simulationErrorMessage =
    simulationState === "rejected"
      ? canSimulate
        ? "SePay sandbox không xử lý được yêu cầu giả lập. Bạn có thể thử lại."
        : "SePay sandbox không xử lý được yêu cầu giả lập."
      : null;

  return (
    <div className="rounded-2xl border border-tenant-foreground/10 bg-tenant-surface p-6 max-sm:p-4 shadow-sm shadow-tenant-foreground/[0.03]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide sf-muted max-sm:text-sm">
            Thanh toán chuyển khoản
          </p>
          <h1
            id="payment-title"
            className="mt-1 text-2xl font-semibold text-tenant-foreground"
          >
            Chờ thanh toán
          </h1>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-700 ring-1 ring-amber-200">
          <span
            aria-hidden="true"
            className="h-2 w-2 animate-pulse rounded-full bg-amber-500"
          />
          Đang chờ xác nhận
        </span>
      </div>

      <p className="mt-3 text-sm leading-6 sf-muted max-sm:text-base">
        Quét mã VietQR hoặc chuyển khoản đúng số tiền và nội dung bên dưới. Trạng
        thái sẽ tự cập nhật khi SePay xác nhận giao dịch.
      </p>
      {data.expires_at ? (
        <div className="mt-3">
          <PaymentExpiryCountdown
            expiresAt={data.expires_at}
            onExpire={onExpire}
          />
        </div>
      ) : null}
      <div className="mt-6 flex flex-col gap-6 sm:flex-row sm:items-start">
        <div className="flex flex-col items-center gap-2">
          {data.qr_url ? (
            <Image
              src={data.qr_url}
              alt="Mã QR chuyển khoản"
              width={280}
              height={280}
              unoptimized
              referrerPolicy="no-referrer"
              className="h-auto w-full max-w-[280px] rounded-xl border border-tenant-foreground/10 bg-white object-contain p-2"
            />
          ) : (
            <div className="flex h-[280px] w-[280px] max-w-full items-center justify-center rounded-xl border border-dashed border-tenant-foreground/20 bg-tenant-background p-4 text-center text-sm sf-muted">
              Chưa có mã QR cho đơn hàng này. Vui lòng chuyển khoản theo thông
              tin bên cạnh.
            </div>
          )}
          <p className="text-xs sf-muted max-sm:text-sm">
            Mã QR được cung cấp bởi SePay
          </p>
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-sm sf-muted max-sm:text-base">
            Số tiền cần thanh toán
          </p>
          <p className="mt-1 text-3xl font-semibold text-tenant-foreground">
            {formatVnd(data.amount_vnd)}
          </p>

          <dl className="mt-5 grid gap-3 text-sm max-sm:text-base">
            <BankDetailRow label="Ngân hàng" value={data.bank_name} />
            <BankDetailRow label="Số tài khoản" value={data.account_number} />
            <BankDetailRow label="Chủ tài khoản" value={data.account_holder} />
            <BankDetailRow label="Mã đơn hàng" value={data.order_number} />
          </dl>
          <div className="mt-5 rounded-xl bg-tenant-background p-4 ring-1 ring-tenant-foreground/10">
            <p className="text-sm font-medium text-tenant-foreground max-sm:text-base">
              Nội dung chuyển khoản
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <code className="select-all break-all rounded-lg bg-tenant-surface px-3 py-2 font-mono text-sm text-tenant-foreground ring-1 ring-tenant-foreground/10 max-sm:max-w-full max-sm:text-base">
                {data.transfer_code}
              </code>
              <button
                type="button"
                onClick={() => void handleCopy(data.transfer_code)}
                className="inline-flex items-center rounded-lg bg-tenant-primary px-3 py-2 max-sm:min-h-12 max-sm:px-4 max-sm:text-base text-sm font-semibold text-tenant-primary-foreground transition hover:bg-tenant-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-background"
              >
                Sao chép
              </button>
            </div>
            <p
              role="status"
              aria-live="polite"
              className="mt-2 min-h-5 text-sm sf-muted"
            >
              {copyState === "copied"
                ? "Đã sao chép nội dung chuyển khoản."
                : null}
              {copyState === "error"
                ? "Không thể sao chép tự động. Vui lòng chọn và sao chép nội dung phía trên."
                : null}
            </p>
          </div>
        </div>
      </div>
      {showSimulationPanel ? (
        <div className="mt-6 rounded-xl border border-sky-200 bg-sky-50 p-4">
          <div className="flex items-start gap-3">
            <FlaskConical
              aria-hidden="true"
              className="mt-0.5 h-5 w-5 shrink-0 text-sky-700"
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-sky-900 max-sm:text-base">
                Mô phỏng SePay
              </p>
              {simulationUncertain ? (
                <p
                  role="status"
                  aria-live="polite"
                  className="mt-2 text-sm leading-6 text-sky-900 max-sm:text-base"
                >
                  SePay chưa xác nhận kết quả. Hệ thống tiếp tục chờ xác nhận giao
                  dịch...
                </p>
              ) : simulationWaiting ? (
                <p
                  role="status"
                  aria-live="polite"
                  className="mt-2 text-sm leading-6 text-sky-900 max-sm:text-base"
                >
                  Đang chờ SePay xác nhận giao dịch...
                </p>
              ) : simulationErrorMessage ? (
                <p
                  role="alert"
                  className="mt-2 text-sm font-medium text-rose-700 max-sm:text-base"
                >
                  {simulationErrorMessage}
                </p>
              ) : (
                <p className="mt-1 text-sm leading-6 text-sky-800 max-sm:text-base">
                  Thanh toán chỉ hoàn tất sau khi SePay xác nhận giao dịch.
                </p>
              )}

              {canSimulate && !simulationWaiting && !simulationUncertain ? (
                <button
                  type="button"
                  onClick={onSimulate}
                  disabled={simulatePending || simulateSuccess}
                  className="mt-3 inline-flex items-center gap-2 rounded-lg bg-tenant-primary px-3 py-2 max-sm:min-h-12 max-sm:px-4 max-sm:text-base text-sm font-semibold text-tenant-primary-foreground transition hover:bg-tenant-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-sky-50 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {simulatePending ? (
                    <>
                      <Loader2
                        aria-hidden="true"
                        className="h-4 w-4 animate-spin"
                      />
                      Đang gửi...
                    </>
                  ) : (
                    "Giả lập quét QR thanh toán"
                  )}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
      <p className="mt-6 text-xs leading-5 sf-muted max-sm:text-sm">
        Vui lòng giữ nguyên nội dung chuyển khoản để hệ thống đối soát thanh toán.
        Trang tự động kiểm tra mỗi 4 giây khi đang mở.
      </p>
    </div>
  );
}

function BankDetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-tenant-foreground/10 pb-2 last:border-b-0 last:pb-0">
      <dt className="shrink-0 sf-muted">{label}</dt>
      <dd className="min-w-0 break-words text-right font-medium text-tenant-foreground">
        {value}
      </dd>
    </div>
  );
}
