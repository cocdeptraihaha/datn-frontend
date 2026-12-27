"use client";

import { useRef, useState } from "react";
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
import BankHubHostedDialog from "./BankHubHostedDialog";
import PaymentNoticesCard from "@/components/admin/PaymentNoticesCard";

type LinkedAccount = NonNullable<BankHubConnectionStatus["account"]>;

function qrStatusLabel(account: LinkedAccount) {
  switch (account.qr_status) {
    case "ready":
      return "Đủ điều kiện thanh toán QR.";
    case "virtual_account_required":
      return "Ngân hàng hoặc loại tài khoản này yêu cầu tài khoản ảo (VA). Tenantify chưa hỗ trợ thanh toán QR qua VA. Hãy hủy liên kết và chọn tài khoản hỗ trợ QR trực tiếp.";
    case "bank_api_disconnected":
      return "Tài khoản đã liên kết nhưng đang mất kết nối với ngân hàng. Chưa thể nhận thanh toán QR.";
    default:
      return "Chưa xác minh được khả năng nhận thanh toán QR của tài khoản này.";
  }
}

const buttonClass =
  "rounded-lg border border-[var(--app-border)] px-4 py-2 text-sm font-semibold text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] disabled:opacity-50";
const dangerButtonClass =
  "rounded-lg border border-[var(--app-danger-border)] px-4 py-2 text-sm font-semibold text-[var(--app-danger)] hover:bg-[var(--app-danger-bg)] disabled:opacity-50";

function accountMatches(a: LinkedAccount | null | undefined, b: LinkedAccount | null) {
  return !!a?.account_key && a.account_key === b?.account_key;
}

export default function BankHubConnection({ tenantId, canViewOrders }: { tenantId: string; canViewOrders: boolean }) {
  const { status, action, hostedSession, notice, iframeRef, verifying, closeHostedLink, refresh, isVerifiedLinked } =
    useBankHubConnection(tenantId);
  const [confirmAccount, setConfirmAccount] = useState<LinkedAccount | null>(null);
  const refreshRef = useRef<HTMLButtonElement>(null);
  const statusRef = useRef<HTMLDivElement>(null);

  const account = status.data?.account;
  const error = action.error ?? status.error;
  const errorMessage = isAxiosError<{ message?: string }>(error)
    ? error.response?.data?.message
    : null;
  const busy = action.isPending || verifying;
  const isUnlink = hostedSession?.purpose === "unlink";
  const confirmValid = accountMatches(account, confirmAccount) && status.data?.enabled === true && status.isSuccess && !status.isFetching;

  return (
    <>
    <SectionCard
      title="SePay Bank Hub sandbox"
      description="Liên kết tài khoản ngân hàng để nhận tiền qua QR. COD luôn khả dụng."
    >
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div ref={statusRef} tabIndex={-1} className="min-w-0 flex-1 basis-72 space-y-2 outline-none">
          {status.isPending && (
            <p className="text-sm text-[var(--app-muted-foreground)]">
              Đang kiểm tra kết nối…
            </p>
          )}
          {error && !hostedSession && (
            <p role="alert" className="text-sm text-[var(--app-danger)]">
              {errorMessage ?? "Không thể kết nối SePay. Vui lòng thử lại."}
            </p>
          )}
          {status.data?.enabled === false && (
            <p className="text-sm text-[var(--app-muted-foreground)]">
              SePay Bank Hub sandbox chưa được cấu hình trên máy chủ.
            </p>
          )}
          {account && (
            <div className="rounded-xl bg-[var(--app-accent)] px-4 py-3 text-sm text-[var(--app-accent-foreground)]">
              <p className="font-semibold">
                Đã liên kết {account.bank_name} •••• {account.last_four}
              </p>
              <p>{account.account_holder}</p>
              <p className="mt-2">
                {status.isSuccess && !status.isFetching
                  ? qrStatusLabel(account)
                  : "Thông tin từ lần kiểm tra trước; đang chờ xác minh lại."}
              </p>
            </div>
          )}
          {notice && !hostedSession && (
            <p
              role="status"
              className="text-sm text-[var(--app-muted-foreground)]"
            >
              {notice}
            </p>
          )}
          {status.data?.enabled && !account && !status.isFetching && !hostedSession && (
            <p className="text-sm font-medium text-[var(--app-card-foreground)]">Chưa liên kết tài khoản ngân hàng.</p>
          )}
          {status.data?.enabled && (
            <p className="max-w-3xl text-xs leading-relaxed text-[var(--app-muted-foreground)]">
              QR trực tiếp: MBBank, ACB, TPBank; VietinBank hoặc Sacombank cá nhân/hộ kinh doanh; VPBank NEO cá nhân. SePay quyết định ngân hàng có mặt trong Sandbox.
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {status.data?.enabled && !account && !hostedSession && (
            <button
              type="button"
              className="rounded-lg bg-[var(--app-primary)] px-4 py-2 text-sm font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] disabled:opacity-50"
              disabled={busy || status.isFetching || !status.isSuccess}
              onClick={() => action.mutate({ purpose: "link" })}
            >
              {action.isPending && action.variables?.purpose === "link"
                ? "Đang tạo phiên liên kết…"
                : "Kết nối tài khoản ngân hàng"}
            </button>
          )}
          {status.data?.enabled && account && !hostedSession && (
            <button
              type="button"
              className={dangerButtonClass}
              disabled={busy || status.isFetching || !status.isSuccess || !account.account_key}
              onClick={() => setConfirmAccount(account)}
            >
              {action.isPending && action.variables?.purpose === "unlink" ? "Đang tạo phiên hủy liên kết…" : "Hủy liên kết"}
            </button>
          )}
          {!hostedSession && (status.data?.enabled || status.isError || status.data?.enabled === false) && (
            <button
              type="button"
              className={buttonClass}
              ref={refreshRef}
              disabled={busy || status.isFetching || isUnlink}
              onClick={refresh}
            >
              Kiểm tra kết nối
            </button>
          )}
        </div>
      </div>
      <BankHubHostedDialog
        url={hostedSession?.url ?? null}
        unlink={isUnlink}
        iframeRef={iframeRef}
        verifying={verifying}
        checking={busy || status.isFetching}
        notice={hostedSession ? notice : null}
        errorMessage={hostedSession && error ? errorMessage ?? "Không thể kết nối SePay. Vui lòng thử lại." : null}
        onClose={closeHostedLink}
        onRefresh={refresh}
        onFocusReturn={() => {
          const button = refreshRef.current;
          if (button && !button.disabled) button.focus();
          else statusRef.current?.focus();
        }}
      />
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
              onClick={() => {
                const accountKey = confirmAccount?.account_key;
                if (!accountKey || !confirmValid) return;
                setConfirmAccount(null);
                action.mutate({ purpose: "unlink", accountKey });
              }}
            >
              Tiếp tục hủy liên kết
            </button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </SectionCard>
    {canViewOrders && isVerifiedLinked && <PaymentNoticesCard tenantId={tenantId} enabled />}
    </>
  );
}
