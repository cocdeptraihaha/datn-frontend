"use client";

import type { RefObject } from "react";
import { Loader2, RefreshCw, X } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

type BankHubHostedDialogProps = {
  url: string | null;
  unlink: boolean;
  iframeRef: RefObject<HTMLIFrameElement | null>;
  verifying: boolean;
  checking: boolean;
  notice: string | null;
  errorMessage: string | null;
  onClose: () => void;
  onRefresh: () => void;
  onFocusReturn: () => void;
};

/** The hosted workflow belongs to SePay. Only the outer viewport is ours to size. */
export default function BankHubHostedDialog({
  url,
  unlink,
  iframeRef,
  verifying,
  checking,
  notice,
  errorMessage,
  onClose,
  onRefresh,
  onFocusReturn,
}: BankHubHostedDialogProps) {
  const action = unlink ? "Hủy liên kết" : "Liên kết";
  const closeLabel = unlink ? "Đóng cửa sổ hủy liên kết" : "Đóng cửa sổ liên kết";

  return (
    <Dialog open={Boolean(url)} onOpenChange={(open) => { if (!open && !verifying) onClose(); }}>
      {url && (
        <DialogContent
          className="z-[70] flex h-[calc(100dvh_-_1rem)] w-[calc(100vw_-_1rem)] max-w-[1040px] flex-col gap-0 overflow-hidden rounded-2xl p-0 sm:h-[calc(100dvh_-_3rem)] sm:w-[calc(100vw_-_3rem)] sm:max-h-[860px] sm:rounded-2xl [&>button]:hidden"
          data-testid="bank-hub-hosted-dialog"
          onPointerDownOutside={(event) => event.preventDefault()}
          onEscapeKeyDown={(event) => { if (verifying) event.preventDefault(); }}
          onCloseAutoFocus={(event) => { event.preventDefault(); onFocusReturn(); }}
        >
          <div className="flex shrink-0 items-start justify-between gap-2 border-b border-[var(--app-border)] px-3 py-3 sm:px-5">
            <div className="min-w-0">
              <DialogTitle className="text-sm leading-tight sm:text-base">
                {action} ngân hàng với SePay
              </DialogTitle>
              <DialogDescription className="mt-1 text-xs leading-snug">
                Hoàn tất các bước trong cửa sổ SePay Sandbox.
              </DialogDescription>
            </div>
            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
              {!unlink && (
                <button
                  type="button"
                  aria-label="Kiểm tra kết nối"
                  title="Kiểm tra kết nối"
                  disabled={checking}
                  onClick={onRefresh}
                  className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[var(--app-border)] px-2.5 py-2 text-xs font-semibold text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:opacity-50 sm:px-3 sm:text-sm"
                >
                  {checking ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="size-4" aria-hidden="true" />}
                  <span className="hidden sm:inline">Kiểm tra kết nối</span>
                </button>
              )}
              <button
                type="button"
                aria-label={closeLabel}
                title={closeLabel}
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-lg text-[var(--app-muted-foreground)] hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] disabled:opacity-50"
                disabled={verifying}
                onClick={onClose}
              >
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
          </div>
          {/* The frame is one scrollable viewport; never clip, scale or manipulate provider contents. */}
          <div className="flex min-h-0 min-w-0 flex-1 bg-white">
            <iframe
              ref={iframeRef}
              src={url}
              title={`${action} tài khoản SePay Bank Hub sandbox`}
              referrerPolicy="no-referrer"
              className="block h-full min-h-0 w-full min-w-0 flex-1 border-0 bg-white"
            />
          </div>
          <div className="shrink-0 border-t border-[var(--app-border)] px-3 py-2 sm:px-5">
            <div className="text-xs leading-snug text-[var(--app-muted-foreground)]">
              {errorMessage && <p role="alert" className="text-[var(--app-danger)]">{errorMessage}</p>}
              {notice ? <p role="status">{notice}</p> : <p>{unlink ? "Xác nhận hủy trực tiếp tại SePay." : "Sau khi hoàn tất, Tenantify sẽ xác minh kết nối."}</p>}
            </div>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
