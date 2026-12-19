"use client";

import Link from "next/link";

export function PaymentLoading({ label }: { label: string }) {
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

export function PaymentNotice({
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

export function PaymentError({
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

export function SandboxIndicator() {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
      <span className="inline-flex items-center rounded-full bg-sky-700 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-white">
        Sandbox
      </span>
      <span>Môi trường thử nghiệm SePay — giao dịch không dùng tiền thật.</span>
    </div>
  );
}
