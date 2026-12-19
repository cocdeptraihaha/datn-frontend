"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { FlaskConical, Loader2 } from "lucide-react";

import { PaymentExpiryCountdown } from "@/components/storefront/PaymentExpiryCountdown";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";

const PAYMENT_TOKEN_PREFIX = "sepay_payment_token:";
const POLL_INTERVAL_MS = 4_000;
const COPY_FEEDBACK_MS = 2_500;

const noopSubscribe = () => () => {};

const vndFormatter = new Intl.NumberFormat("vi-VN", {
  style: "currency",
  currency: "VND",
  maximumFractionDigits: 0,
});

type PaymentStatus = "pending" | "paid" | "cancelled" | "expired";

type SimulationState = "requested" | "accepted" | "uncertain" | "rejected";

type SepayBankHubStatus = {
  order_number: string;
  status: PaymentStatus;
  qr_url: string | null;
  amount_vnd: number;
  bank_name: string;
  account_number: string;
  account_holder: string;
  transfer_code: string;
  can_simulate: boolean;
  simulation_state?: SimulationState | null;
  expires_at?: string | null;
};

type CopyState = "idle" | "copied" | "error";

function formatVnd(amount: number) {
  return vndFormatter.format(amount);
}

function readPaymentToken(orderNumber: string | null) {
  if (!orderNumber || typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(
      `${PAYMENT_TOKEN_PREFIX}${orderNumber}`,
    );
  } catch {
    return null;
  }
}

function usePaymentToken(orderNumber: string | null) {
  return useSyncExternalStore<string | null | undefined>(
    noopSubscribe,
    () => readPaymentToken(orderNumber),
    () => undefined,
  );
}

export default function CheckoutPaymentPage() {
  return (
    <main className="sf-canvas min-h-screen px-4 py-10 sm:px-6 max-sm:py-6">
      <div className="mx-auto w-full max-w-3xl">
        <Suspense
          fallback={<PaymentLoading label="Đang tải thông tin thanh toán..." />}
        >
          <PaymentStatusContent />
        </Suspense>
      </div>
    </main>
  );
}

function PaymentStatusContent() {
  const searchParams = useSearchParams();
  const orderNumber = searchParams.get("order_number")?.trim() ?? "";
  const token = usePaymentToken(orderNumber || null);

  const [copyState, setCopyState] = useState<CopyState>("idle");
  const [expiredForOrder, setExpiredForOrder] = useState<string | null>(null);
  const simulateInFlightRef = useRef(false);

  const handleExpire = useCallback(() => {
    setExpiredForOrder(orderNumber);
  }, [orderNumber]);

  const clientExpired =
    orderNumber !== "" && expiredForOrder === orderNumber;

  const statusQuery = useQuery({
    queryKey: ["checkout", "sepay-bank-hub", "status", orderNumber],
    enabled: Boolean(orderNumber && token),
    queryFn: async () => {
      if (!orderNumber) throw new Error("MISSING_ORDER");
      if (!token) throw new Error("MISSING_TOKEN");

      const response = await api.get("/checkout/sepay-bank-hub/status", {
        headers: { "X-Payment-Token": token },
      });

      const data = unwrapData<SepayBankHubStatus>(response.data);

      if (!data || data.order_number !== orderNumber) {
        throw new Error("ORDER_MISMATCH");
      }

      return data;
    },
    retry: (failureCount, error) => {
      const code = error instanceof Error ? error.message : "";
      if (
        code === "ORDER_MISMATCH" ||
        code === "MISSING_ORDER" ||
        code === "MISSING_TOKEN"
      ) {
        return false;
      }
      return failureCount < 2;
    },
    retryDelay: (attemptIndex) =>
      Math.min(1_000 * 2 ** attemptIndex, POLL_INTERVAL_MS),
    staleTime: 0,
    refetchInterval: ({ state }) => {
      if (state.data?.status !== "pending") return false;
      const rawExpiry = state.data.expires_at;
      if (rawExpiry) {
        const expiryMs = Date.parse(rawExpiry);
        if (Number.isFinite(expiryMs) && Date.now() >= expiryMs) {
          return false;
        }
      }
      return POLL_INTERVAL_MS;
    },
    refetchIntervalInBackground: false,
  });

  const simulateMutation = useMutation({
    mutationFn: async () => {
      if (!orderNumber) throw new Error("MISSING_ORDER");
      if (!token) throw new Error("MISSING_TOKEN");

      // The status page never trusts this response as proof of payment: 202
      // only means the sandbox accepted the request. The webhook/IPN still has
      // to confirm, and the status query keeps polling until it does.
      try {
        const response = await api.post(
          "/checkout/sepay-bank-hub/simulate",
          { order_number: orderNumber },
          { headers: { "X-Payment-Token": token } },
        );

        return response.status;
      } catch (error) {
        const status = (
          error as { response?: { status?: unknown } } | null
        )?.response?.status;
        console.error(
          "sepay bank hub simulation request failed",
          typeof status === "number"
            ? `status ${status}`
            : error instanceof Error
              ? error.message
              : "unknown error",
        );
        throw error;
      } finally {
        try {
          await statusQuery.refetch();
        } catch {
          // The status query renders its own error state.
        }
      }
    },
  });

  const handleSimulate = () => {
    if (!orderNumber || !token) return;
    if (
      simulateInFlightRef.current ||
      simulateMutation.isPending ||
      simulateMutation.isSuccess
    ) {
      return;
    }
    simulateInFlightRef.current = true;
    simulateMutation.mutate(undefined, {
      onSettled: () => {
        simulateInFlightRef.current = false;
      },
    });
  };

  const refetch = statusQuery.refetch;

  useEffect(() => {
    if (copyState === "idle") return;
    const timer = window.setTimeout(
      () => setCopyState("idle"),
      COPY_FEEDBACK_MS,
    );
    return () => window.clearTimeout(timer);
  }, [copyState]);

  const handleCopy = async (value: string) => {
    try {
      if (!navigator.clipboard) throw new Error("CLIPBOARD_UNAVAILABLE");
      await navigator.clipboard.writeText(value);
      setCopyState("copied");
    } catch {
      setCopyState("error");
    }
  };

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
  const simulationWaiting =
    simulationState === "requested" || simulationState === "accepted";
  const simulationUncertain = simulationState === "uncertain";
  const showSimulationPanel =
    showPending && (canSimulate || simulationState !== null);
  const simulationErrorMessage =
    simulationState === "rejected"
      ? canSimulate
        ? "SePay sandbox không xử lý được yêu cầu giả lập. Bạn có thể thử lại."
        : "SePay sandbox không xử lý được yêu cầu giả lập."
      : null;

  return (
    <section aria-labelledby="payment-title" className="flex flex-col gap-6">
      <SandboxIndicator />

      {showPending ? (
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
            Quét mã VietQR hoặc chuyển khoản đúng số tiền và nội dung bên dưới.
            Trạng thái sẽ tự cập nhật khi SePay xác nhận giao dịch.
          </p>
          {data.expires_at ? (
            <div className="mt-3">
              <PaymentExpiryCountdown
                expiresAt={data.expires_at}
                onExpire={handleExpire}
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
                  Chưa có mã QR cho đơn hàng này. Vui lòng chuyển khoản theo
                  thông tin bên cạnh.
                </div>
              )}
              <p className="text-xs sf-muted max-sm:text-sm">
                Mã QR được cung cấp bởi SePay
              </p>
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-sm sf-muted max-sm:text-base">Số tiền cần thanh toán</p>
              <p className="mt-1 text-3xl font-semibold text-tenant-foreground">
                {formatVnd(data.amount_vnd)}
              </p>

              <dl className="mt-5 grid gap-3 text-sm max-sm:text-base">
                <BankDetailRow label="Ngân hàng" value={data.bank_name} />
                <BankDetailRow
                  label="Số tài khoản"
                  value={data.account_number}
                />
                <BankDetailRow
                  label="Chủ tài khoản"
                  value={data.account_holder}
                />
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
                    <p role="status" aria-live="polite" className="mt-2 text-sm leading-6 text-sky-900 max-sm:text-base">
                      SePay chưa xác nhận kết quả. Hệ thống tiếp tục chờ xác nhận
                      giao dịch...
                    </p>
                  ) : simulationWaiting ? (
                    <p role="status" aria-live="polite" className="mt-2 text-sm leading-6 text-sky-900 max-sm:text-base">
                      Đang chờ SePay xác nhận giao dịch...
                    </p>
                  ) : simulationErrorMessage ? (
                    <p role="alert" className="mt-2 text-sm font-medium text-rose-700 max-sm:text-base">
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
                      onClick={handleSimulate}
                      disabled={
                        simulateMutation.isPending || simulateMutation.isSuccess
                      }
                      className="mt-3 inline-flex items-center gap-2 rounded-lg bg-tenant-primary px-3 py-2 max-sm:min-h-12 max-sm:px-4 max-sm:text-base text-sm font-semibold text-tenant-primary-foreground transition hover:bg-tenant-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-sky-50 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {simulateMutation.isPending ? (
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
            Vui lòng giữ nguyên nội dung chuyển khoản để hệ thống đối soát thanh
            toán. Trang tự động kiểm tra mỗi 4 giây khi đang mở.
          </p>
        </div>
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
            <span className="font-mono font-semibold break-all">{data.order_number}</span>{" "}
            đã được thanh toán thành công.
          </p>
          <p className="mt-2 text-sm max-sm:text-base">
            Số tiền:{" "}
            <span className="font-semibold">{formatVnd(data.amount_vnd)}</span>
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
            <span className="font-mono font-semibold break-all">{data.order_number}</span>{" "}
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

function PaymentLoading({ label }: { label: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-40 items-center justify-center rounded-2xl border border-tenant-foreground/10 bg-tenant-surface p-8 max-sm:p-4 sf-muted shadow-sm shadow-tenant-foreground/[0.03]"
    >
      <span className="inline-flex items-center gap-3">
        <span
          aria-hidden="true"
          className="h-4 w-4 animate-spin rounded-full border-2 border-tenant-foreground/20 border-t-tenant-foreground"
        />
        {label}
      </span>
    </div>
  );
}

function PaymentNotice({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div
      role="alert"
      className="rounded-2xl border border-amber-200 bg-amber-50 p-6 max-sm:p-4 text-amber-900"
    >
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="mt-2 text-sm leading-6 max-sm:text-base">{description}</p>
      <Link
        href="/"
        className="mt-4 inline-flex items-center rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 max-sm:min-h-12 max-sm:text-base text-sm font-medium text-amber-900 transition hover:bg-amber-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-700 focus-visible:ring-offset-2 focus-visible:ring-offset-amber-50"
      >
        Về trang chủ
      </Link>
    </div>
  );
}

function PaymentError({
  error,
  onRetry,
}: {
  error: unknown;
  onRetry: () => void;
}) {
  const code = error instanceof Error ? error.message : "";
  const isMismatch = code === "ORDER_MISMATCH";

  return (
    <div
      role="alert"
      className="rounded-2xl border border-rose-200 bg-rose-50 p-6 max-sm:p-4 text-rose-900"
    >
      <h1 className="text-2xl font-semibold">
        {isMismatch
          ? "Thông tin thanh toán không khớp"
          : "Không thể tải trạng thái thanh toán"}
      </h1>
      <p className="mt-3 text-sm leading-6 max-sm:text-base">
        {isMismatch
          ? "Dữ liệu trả về không thuộc đơn hàng bạn đang xem. Vì lý do an toàn, thông tin thanh toán không được hiển thị."
          : "Kết nối tạm thời bị gián đoạn. Hệ thống đã tự thử lại nhưng chưa thành công."}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {isMismatch ? null : (
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center rounded-lg bg-tenant-primary px-4 py-2 max-sm:min-h-12 max-sm:text-base text-sm font-medium text-tenant-primary-foreground transition hover:bg-tenant-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-rose-50"
          >
            Thử lại
          </button>
        )}
        <Link
          href="/"
          className="inline-flex items-center rounded-lg border border-rose-300 bg-rose-50 px-4 py-2 max-sm:min-h-12 max-sm:text-base text-sm font-medium text-rose-900 transition hover:bg-rose-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-700 focus-visible:ring-offset-2 focus-visible:ring-offset-rose-50"
        >
          Về trang chủ
        </Link>
      </div>
    </div>
  );
}

function SandboxIndicator() {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
      <span className="inline-flex items-center rounded-full bg-sky-700 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-white">
        Sandbox
      </span>
      <span>Môi trường thử nghiệm SePay — giao dịch không dùng tiền thật.</span>
    </div>
  );
}

function BankDetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-tenant-foreground/10 pb-2 last:border-b-0 last:pb-0">
      <dt className="shrink-0 sf-muted">{label}</dt>
      <dd className="min-w-0 break-words text-right font-medium text-tenant-foreground">{value}</dd>
    </div>
  );
}
