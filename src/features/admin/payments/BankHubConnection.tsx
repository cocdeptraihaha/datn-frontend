"use client";

import { isAxiosError } from "axios";
import { SectionCard } from "@/components/admin/AdminUI";
import { useBankHubConnection } from "./useBankHubConnection";

const buttonClass =
  "rounded-lg border border-[var(--app-border)] px-4 py-2 text-sm font-semibold text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] disabled:opacity-50";

export default function BankHubConnection({ tenantId }: { tenantId: string }) {
  const { status, link, hostedLink, notice, iframeRef, closeHostedLink } =
    useBankHubConnection(tenantId);

  const account = status.data?.account;
  const error = link.error ?? status.error;
  const errorMessage = isAxiosError<{ message?: string }>(error)
    ? error.response?.data?.message
    : null;

  return (
    <SectionCard
      title="SePay Bank Hub sandbox"
      description="Quản lý tài khoản mẫu MBBank hoặc ACB. Checkout của shop hỗ trợ COD. Shop đã liên kết tài khoản nhận tiền hợp lệ có thể bật thanh toán QR qua SePay."
    >
      {status.isPending && (
        <p className="text-sm text-[var(--app-muted-foreground)]">
          Đang kiểm tra kết nối…
        </p>
      )}
      {error && (
        <p role="alert" className="mb-4 text-sm text-[var(--app-danger)]">
          {errorMessage ?? "Không thể kết nối SePay. Vui lòng thử lại."}
        </p>
      )}
      {status.data?.enabled === false && (
        <p className="text-sm text-[var(--app-muted-foreground)]">
          SePay Bank Hub sandbox chưa được cấu hình trên máy chủ.
        </p>
      )}
      {account && (
        <div className="mb-4 rounded-xl bg-[var(--app-accent)] px-4 py-3 text-sm text-[var(--app-accent-foreground)]">
          <p className="font-semibold">
            Đã liên kết {account.bank_name} •••• {account.last_four}
          </p>
          <p>{account.account_holder}</p>
        </div>
      )}
      {notice && !account && (
        <p
          role="status"
          className="mb-4 text-sm text-[var(--app-muted-foreground)]"
        >
          {notice}
        </p>
      )}
      {hostedLink && !account && (
        <div className="mb-4 space-y-3">
          <iframe
            ref={iframeRef}
            src={hostedLink}
            title="Liên kết tài khoản SePay Bank Hub sandbox"
            referrerPolicy="no-referrer"
            className="h-[580px] w-full rounded-xl border border-[var(--app-border)]"
          />
          <button
            type="button"
            className={buttonClass}
            onClick={closeHostedLink}
          >
            Đóng cửa sổ liên kết
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {status.data?.enabled && !account && !hostedLink && (
          <button
            type="button"
            className="rounded-lg bg-[var(--app-primary)] px-4 py-2 text-sm font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
            disabled={link.isPending}
            onClick={() => link.mutate()}
          >
            {link.isPending
              ? "Đang tạo phiên liên kết…"
              : "Kết nối tài khoản ngân hàng"}
          </button>
        )}
        {(status.data?.enabled || status.isError) && (
          <button
            type="button"
            className={buttonClass}
            disabled={status.isFetching}
            onClick={() => void status.refetch()}
          >
            Kiểm tra kết nối
          </button>
        )}
      </div>
    </SectionCard>
  );
}
