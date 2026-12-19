"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Loader2 } from "lucide-react";
import { usePaymentToken } from "../sepay-payment-token";
import { usePaymentStatus } from "./usePaymentStatus";
import {
  PaymentError,
  PaymentLoading,
  PaymentNotice,
  SandboxIndicator,
} from "./payment-ui";
import PendingPaymentPanel from "./PendingPaymentPanel";

const vndFormatter = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

function vndText(amount: number) {
  return vndFormatter.format(amount);
}

export default function PaymentStatusContent() {
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get("order_number")?.trim() ?? "";
  const token = usePaymentToken(orderNumber || null);
  const [expiredForOrder, setExpiredForOrder] = useState<string | null>(null);

  const handleExpire = useCallback(() => {
    setExpiredForOrder(orderNumber);
  }, [orderNumber]);

  const clientExpired = orderNumber !== "" && expiredForOrder === orderNumber;
  const { statusQuery, simulateMutation, handleSimulate } = usePaymentStatus(
    orderNumber,
    token,
  );
  const refetch = statusQuery.refetch;

  if (token === undefined) {
    return <PaymentLoading label="Đang tải thông tin thanh toán..." />;
  }

  if (!orderNumber) {
    return (
      <PaymentNotice
        title="Thiếu mã đơn hàng"
        description="Đường dẫn thanh toán không có mã đơn hàng. Vui lòng quay lại giỏ hàng và bắt đầu thanh toán lại."
      />
    );
  }

  if (!token) {
    return (
      <PaymentNotice
        title="Không tìm thấy phiên thanh toán"
        description="Mở lại đơn trong tab đã dùng để đặt hàng để xem thông tin thanh toán."
      />
    );
  }

  if (statusQuery.isPending) {
    return <PaymentLoading label="Đang tải thông tin thanh toán..." />;
  }

  if (statusQuery.isError) {
    return (
      <PaymentError error={statusQuery.error} onRetry={() => void refetch()} />
    );
  }

  const data = statusQuery.data;
  if (!data) {
    return <PaymentLoading label="Đang tải thông tin thanh toán..." />;
  }

  const isExpired =
    data.status === "expired" ||
    (data.status === "pending" && clientExpired);
  const showPending = data.status === "pending" && !isExpired;
  const simulationState = data.simulation_state ?? null;
  const canSimulate = data.can_simulate === true;

  return (
    <section aria-labelledby="payment-title" className="flex flex-col gap-6">
      <SandboxIndicator />

      {showPending ? (
        <PendingPaymentPanel
          data={data}
          onExpire={handleExpire}
          simulationState={simulationState}
          canSimulate={canSimulate}
          simulatePending={simulateMutation.isPending}
          simulateSuccess={simulateMutation.isSuccess}
          onSimulate={handleSimulate}
        />
      ) : null}

      {isExpired ? (
        <div
          role="alert"
          className="rounded-2xl border border-amber-200 bg-amber-50 p-6 max-sm:p-4 text-amber-900"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-700 max-sm:text-sm">
            Hết thời gian thanh toán
          </p>
          <h1 id="payment-title" className="mt-1 text-2xl font-semibold">
            Đã hết hạn thanh toán
          </h1>
          <p className="mt-3 text-sm leading-6 max-sm:text-base">
            Đơn hàng{" "}
            <span className="font-mono font-semibold break-all">
              {data.order_number}
            </span>{" "}
            đã hết thời gian giữ chỗ thanh toán. Vui lòng quay lại đơn hàng hoặc
            đặt đơn mới.
          </p>
        </div>
      ) : null}

      {data.status === "paid" ? (
        <div
          role="status"
          className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 max-sm:p-4 text-emerald-900"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700 max-sm:text-sm">
            Thanh toán hoàn tất
          </p>
          <h1 id="payment-title" className="mt-1 text-2xl font-semibold">
            Đã thanh toán
          </h1>
          <p className="mt-3 text-sm leading-6 max-sm:text-base">
            Đơn hàng{" "}
            <span className="font-mono font-semibold break-all">
              {data.order_number}
            </span>{" "}
            đã được thanh toán thành công.
          </p>
          <p className="mt-2 text-sm max-sm:text-base">
            Số tiền:{" "}
            <span className="font-semibold">{vndText(data.amount_vnd)}</span>
          </p>
        </div>
      ) : null}

      {data.status === "cancelled" ? (
        <div
          role="alert"
          className="rounded-2xl border border-rose-200 bg-rose-50 p-6 max-sm:p-4 text-rose-900"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-rose-700 max-sm:text-sm">
            Giao dịch không thành công
          </p>
          <h1 id="payment-title" className="mt-1 text-2xl font-semibold">
            Đơn đã hủy
          </h1>
          <p className="mt-3 text-sm leading-6 max-sm:text-base">
            Đơn hàng{" "}
            <span className="font-mono font-semibold break-all">
              {data.order_number}
            </span>{" "}
            đã bị hủy hoặc giao dịch chuyển khoản không được xác nhận. Vui lòng
            quay lại cửa hàng để đặt đơn mới.
          </p>
        </div>
      ) : null}
      <div className="flex flex-wrap items-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center rounded-lg border border-tenant-foreground/10 bg-tenant-surface px-4 py-2 max-sm:min-h-12 max-sm:text-base text-sm font-medium text-tenant-foreground transition hover:bg-tenant-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface"
        >
          Về trang chủ
        </Link>
        {showPending ? (
          <button
            type="button"
            onClick={() => void refetch()}
            disabled={statusQuery.isFetching}
            className="inline-flex items-center gap-2 rounded-lg border border-tenant-foreground/10 bg-tenant-surface px-4 py-2 max-sm:min-h-12 max-sm:text-base text-sm font-medium text-tenant-foreground transition hover:bg-tenant-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface disabled:opacity-60"
          >
            {statusQuery.isFetching ? (
              <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
            ) : null}
            Kiểm tra lại
          </button>
        ) : null}
      </div>
    </section>
  );
}
