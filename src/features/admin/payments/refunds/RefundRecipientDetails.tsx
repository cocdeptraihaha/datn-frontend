"use client";

import { useEffect, useRef, useState } from "react";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { formatDateTime } from "@/lib/format";

type Recipient = {
  bank_name: string;
  bank_account_number: string;
  bank_account_holder: string;
  submitted_at: string;
};

type ViewState =
  | { kind: "hidden" }
  | { kind: "loading" }
  | { kind: "loaded"; recipient: Recipient | null }
  | { kind: "error" };

const buttonClass = "inline-flex min-h-10 items-center justify-center rounded-lg border border-[var(--app-border)] px-3 py-2 text-xs font-semibold hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]";

export default function RefundRecipientDetails({
  tenantId,
  refundId,
  status,
}: {
  tenantId: string;
  refundId: number;
  status: string;
}) {
  const [view, setView] = useState<ViewState>({ kind: "hidden" });
  const request = useRef<AbortController | null>(null);

  useEffect(() => () => request.current?.abort(), []);

  function hide() {
    request.current?.abort();
    request.current = null;
    setView({ kind: "hidden" });
  }

  async function reveal() {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setView({ kind: "loading" });
    try {
      const response = await api.get(`/admin/refunds/${refundId}/recipient`, {
        signal: controller.signal,
        headers: { "X-Tenant-Id": tenantId },
      });
      const recipient = unwrapData<Recipient | null>(response.data);
      if (!controller.signal.aborted) {
        setView({ kind: "loaded", recipient: recipient ?? null });
      }
    } catch {
      // Do not display server response bodies or log sensitive data.
      if (!controller.signal.aborted) setView({ kind: "error" });
    } finally {
      if (request.current === controller) request.current = null;
    }
  }

  return (
    <section aria-label="Thông tin nhận tiền hoàn" className="mx-4 mb-4 space-y-3 rounded-lg border border-[var(--app-border)] p-4 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-semibold">Thông tin nhận tiền hoàn</h3>
        {view.kind === "hidden" ? (
          <button type="button" className={buttonClass} onClick={() => void reveal()}>
            Xem thông tin nhận tiền
          </button>
        ) : (
          <button type="button" className={buttonClass} onClick={hide}>
            Ẩn thông tin nhận tiền
          </button>
        )}
      </div>
      <p className="text-xs text-[var(--app-muted-foreground)]">
        Chỉ chủ cửa hàng được xem. {status.toLowerCase() === "approved" ? "Hãy đối chiếu thông tin đã khóa trước khi chuyển khoản hoàn tiền thủ công." : "Khách vẫn có thể chỉnh sửa. Chỉ chuyển khoản sau khi duyệt và mở lại thông tin nhận tiền."}
      </p>
      {view.kind === "loading" && <p role="status">Đang tải thông tin nhận tiền.</p>}
      {view.kind === "error" && (
        <div role="alert" className="space-y-2 text-[var(--app-danger)]">
          <p>Không thể tải thông tin nhận tiền.</p>
          <button type="button" className={buttonClass} onClick={() => void reveal()}>Thử lại</button>
        </div>
      )}
      {view.kind === "loaded" && (view.recipient ? (
        <dl className="space-y-2">
          <div><dt className="text-xs text-[var(--app-muted-foreground)]">Ngân hàng</dt><dd className="font-medium break-words">{view.recipient.bank_name}</dd></div>
          <div><dt className="text-xs text-[var(--app-muted-foreground)]">Số tài khoản</dt><dd className="font-mono font-medium break-all">{view.recipient.bank_account_number}</dd></div>
          <div><dt className="text-xs text-[var(--app-muted-foreground)]">Chủ tài khoản</dt><dd className="font-medium break-words">{view.recipient.bank_account_holder}</dd></div>
          <div><dt className="text-xs text-[var(--app-muted-foreground)]">Thời điểm cung cấp</dt><dd>{formatDateTime(view.recipient.submitted_at)}</dd></div>
        </dl>
      ) : <p role="status">Khách hàng chưa cung cấp thông tin nhận tiền.</p>)}
    </section>
  );
}
