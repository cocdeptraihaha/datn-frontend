"use client";

import { useState } from "react";
import { isAxiosError } from "axios";
import { SectionCard } from "@/components/admin/AdminUI";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useBankHubConnection, type BankHubConnectionStatus } from "./useBankHubConnection";

type LinkedAccount = NonNullable<BankHubConnectionStatus["account"]>;

const buttonClass =
  "rounded-lg border border-[var(--app-border)] px-4 py-2 text-sm font-semibold text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] disabled:opacity-50";
const dangerButtonClass =
  "rounded-lg border border-[var(--app-danger-border)] px-4 py-2 text-sm font-semibold text-[var(--app-danger)] hover:bg-[var(--app-danger-bg)] disabled:opacity-50";

function accountMatches(a: LinkedAccount | null | undefined, b: LinkedAccount | null) {
  return !!a && !!b && a.bank_name === b.bank_name && a.last_four === b.last_four && a.account_holder === b.account_holder;
}

export default function BankHubConnection({ tenantId }: { tenantId: string }) {
  const { status, action, hostedSession, notice, iframeRef, verifying, closeHostedLink, refresh } =
    useBankHubConnection(tenantId);
  const [confirmAccount, setConfirmAccount] = useState<LinkedAccount | null>(null);

  const account = status.data?.account;
  const error = action.error ?? status.error;
  const errorMessage = isAxiosError<{ message?: string }>(error)
    ? error.response?.data?.message
    : null;
  const busy = action.isPending || verifying;
  const isUnlink = hostedSession?.purpose === "unlink";
  const confirmValid = accountMatches(account, confirmAccount) && status.data?.enabled === true && status.isSuccess && !status.isFetching;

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
      {notice && (
        <p
          role="status"
          className="mb-4 text-sm text-[var(--app-muted-foreground)]"
        >
          {notice}
        </p>
      )}
      {hostedSession && (
        <div className="mb-4 space-y-3">
          <iframe
            ref={iframeRef}
            src={hostedSession.url}
            title={`${isUnlink ? "Hủy liên kết" : "Liên kết"} tài khoản SePay Bank Hub sandbox`}
            referrerPolicy="no-referrer"
            className="h-[580px] w-full rounded-xl border border-[var(--app-border)]"
          />
          <button
            type="button"
            className={buttonClass}
            disabled={verifying}
            onClick={closeHostedLink}
          >
            {isUnlink ? "Đóng cửa sổ hủy liên kết" : "Đóng cửa sổ liên kết"}
          </button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {status.data?.enabled && !account && !hostedSession && (
          <button
            type="button"
            className="rounded-lg bg-[var(--app-primary)] px-4 py-2 text-sm font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
            disabled={busy || status.isFetching || !status.isSuccess}
            onClick={() => action.mutate("link")}
          >
            {action.isPending && action.variables === "link"
              ? "Đang tạo phiên liên kết…"
              : "Kết nối tài khoản ngân hàng"}
          </button>
        )}
        {status.data?.enabled && account && !hostedSession && (
          <button
            type="button"
            className={dangerButtonClass}
            disabled={busy || status.isFetching || !status.isSuccess}
            onClick={() => setConfirmAccount(account)}
          >
            {action.isPending && action.variables === "unlink" ? "Đang tạo phiên hủy liên kết…" : "Hủy liên kết"}
          </button>
        )}
        {(status.data?.enabled || status.isError || status.data?.enabled === false) && (
          <button
            type="button"
            className={buttonClass}
            disabled={busy || status.isFetching || isUnlink}
            onClick={refresh}
          >
            Kiểm tra kết nối
          </button>
        )}
      </div>
      <Dialog open={!!confirmAccount} onOpenChange={(open) => { if (!open) setConfirmAccount(null); }}>
        <DialogContent className="max-h-[85vh] w-[calc(100%_-_2rem)] overflow-y-auto rounded-2xl sm:w-full sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Hủy liên kết tài khoản ngân hàng?</DialogTitle>
            <DialogDescription>
              Bạn sẽ được chuyển đến cửa sổ SePay để xác nhận hủy liên kết {confirmAccount?.bank_name} •••• {confirmAccount?.last_four}. Sau khi hủy, thanh toán QR và đối soát tự động qua tài khoản này có thể dừng. Lịch sử giao dịch đã ghi nhận được giữ lại. Hệ thống kiểm tra giao dịch QR đang chờ chưa hết hạn khi tạo phiên hủy. Trước khi tiếp tục, hãy bảo đảm không còn giao dịch đang chờ và không phát sinh QR mới trong lúc xác nhận.
            </DialogDescription>
          </DialogHeader>
          {!confirmValid && <p role="alert" className="text-sm text-[var(--app-danger)]">Kết nối đang được kiểm tra hoặc đã thay đổi. Vui lòng đóng và kiểm tra lại trước khi tiếp tục.</p>}
          <DialogFooter className="gap-2">
            <button type="button" className={buttonClass} onClick={() => setConfirmAccount(null)}>Giữ liên kết</button>
            <button
              type="button"
              className={dangerButtonClass}
              disabled={!confirmValid || busy}
              onClick={() => { setConfirmAccount(null); action.mutate("unlink"); }}
            >
              Tiếp tục hủy liên kết
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SectionCard>
  );
}
