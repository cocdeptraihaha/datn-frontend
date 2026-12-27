"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useCustomerAuth } from "@/components/storefront/CustomerAuthProvider";
import { getRequestedTenantHost } from "@/lib/api";
import customerApi from "@/lib/customerApi";
import { formatMoney } from "@/lib/format";
import { queryKeys } from "@/lib/query-keys";

type CancellationRefund = {
  id: number;
  amount_dong: number;
  status: string;
  recipient_required: boolean;
  recipient_submitted: boolean;
  recipient_editable: boolean;
  bank_name: string | null;
  bank_account_last4: string | null;
};

type RefundResponse = { data: CancellationRefund | null };
const inputStyle = "mt-1 block min-h-11 w-full rounded-lg border border-tenant-foreground/30 bg-tenant-surface px-3 text-tenant-foreground focus-visible:outline-2 focus-visible:outline-tenant-primary";
const buttonStyle = "min-h-11 rounded-lg bg-tenant-primary px-4 text-sm font-semibold text-tenant-primary-foreground disabled:opacity-50";
const statusText: Record<string, string> = {
  pending: "Chờ cửa hàng duyệt",
  approved: "Đã duyệt, chờ cửa hàng chuyển khoản",
  confirmed: "Cửa hàng đã xác nhận hoàn tiền",
};

function RecipientForm({ endpoint, previousBank, onCancel, onSaved, onStale }: {
  endpoint: string;
  previousBank: string | null;
  onCancel?: () => void;
  onSaved: (refund: CancellationRefund) => void;
  onStale: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (request.current) return;
    const fields = new FormData(event.currentTarget);
    const field = (name: string) => String(fields.get(name) ?? "").trim();
    const bank = field("bank_name");
    const number = field("bank_account_number");
    const holder = field("bank_account_holder");
    if (!bank || bank.length > 120 || !holder || holder.length > 120 ||
        !/^[0-9]{4,34}$/.test(number) || fields.get("confirmed") !== "on") {
      setError("Kiểm tra lại ngân hàng, số tài khoản (4–34 chữ số), tên chủ tài khoản và ô xác nhận.");
      return;
    }
    const controller = new AbortController();
    request.current = controller;
    setSaving(true);
    setError("");
    try {
      // Do not put bank details in a mutation cache, logs, URL or persistent storage.
      const response = await customerApi.patch<RefundResponse>(endpoint, {
        bank_name: bank, bank_account_number: number, bank_account_holder: holder, confirmed: true,
      }, { signal: controller.signal });
      if (controller.signal.aborted) return;
      if (!response.data.data?.recipient_submitted) {
        setError("Chưa xác nhận được thông tin đã lưu. Hãy kiểm tra lại trạng thái.");
        onStale();
        return;
      }
      onSaved(response.data.data);
    } catch (err) {
      if (controller.signal.aborted) return;
      const code = isAxiosError(err) ? err.response?.status : undefined;
      if (code === 409 || code === 403 || code === 404) {
        setError("Yêu cầu không còn cho phép cập nhật. Hãy kiểm tra trạng thái mới nhất.");
        onStale();
      } else {
        setError("Chưa lưu được thông tin. Kiểm tra lại các trường rồi thử lại.");
      }
    } finally {
      if (!controller.signal.aborted) setSaving(false);
      request.current = null;
    }
  };

  return (
    <form onSubmit={submit} autoComplete="off" aria-label="Tài khoản nhận hoàn tiền" className="space-y-3">
      <p>Cửa hàng cần thông tin dưới đây để chuyển khoản hoàn tiền. Không nhập số thẻ, mật khẩu hoặc mã OTP.</p>
      <fieldset disabled={saving} className="space-y-3">
        <label className="block">Tên ngân hàng
          <input className={inputStyle} name="bank_name" maxLength={120} required defaultValue={previousBank ?? ""} />
        </label>
        <label className="block">Số tài khoản
          <input className={inputStyle} name="bank_account_number" type="text" inputMode="numeric" pattern="[0-9]{4,34}" minLength={4} maxLength={34} title="Từ 4 đến 34 chữ số" required />
        </label>
        <label className="block">Tên chủ tài khoản
          <input className={inputStyle} name="bank_account_holder" maxLength={120} required />
        </label>
        <label className="flex items-start gap-2">
          <input name="confirmed" type="checkbox" required className="mt-1" />
          Tôi đã kiểm tra thông tin và xác nhận đây là tài khoản nhận khoản hoàn của đơn này.
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className={buttonStyle}>{saving ? "Đang lưu…" : "Lưu thông tin nhận tiền"}</button>
          {onCancel && <button type="button" onClick={onCancel} className="min-h-11 underline">Không thay đổi</button>}
        </div>
      </fieldset>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

export default function CancellationRefundPanel({ orderNumber }: { orderNumber: string }) {
  const { customer, account } = useCustomerAuth();
  if (!customer) return null;
  const scope = [getRequestedTenantHost(), account?.id ?? null, customer.id, orderNumber] as const;
  return <ScopedRefund key={JSON.stringify(scope)} scope={scope} />;
}

function ScopedRefund({ scope }: { scope: readonly [string | null, number | null, number, string] }) {
  const endpoint = `/customer/orders/${encodeURIComponent(scope[3])}/cancellation-refund`;
  const queryKey = [...queryKeys.customerOrders, "cancellation-refund", ...scope] as const;
  const client = useQueryClient();
  const [editing, setEditing] = useState(false);
  const query = useQuery({
    queryKey,
    queryFn: async ({signal}) => (await customerApi.get<RefundResponse>(endpoint, {signal})).data.data,
    retry: false,
    gcTime: 0,
  });
  if (query.isLoading) return <p role="status">Đang kiểm tra yêu cầu hoàn tiền…</p>;
  if (query.isError) return <p role="alert">Không tải được thông tin hoàn tiền. <button type="button" className="underline" onClick={() => void query.refetch()}>Thử lại</button></p>;
  const refund = query.data;
  if (!refund) return null;
  const editable = refund.recipient_required && refund.recipient_editable && refund.status === "pending";
  return <section aria-label="Hoàn tiền do hủy đơn" className="space-y-3 rounded-xl border border-tenant-foreground/15 bg-tenant-background p-4 text-sm">
    <h3 className="font-semibold">Hoàn tiền do hủy đơn</h3>
    <p>{formatMoney(refund.amount_dong)} · {statusText[refund.status] ?? "Đang xử lý"}</p>
    {refund.recipient_submitted && <p role="status">
      Đã cung cấp tài khoản nhận tiền{refund.bank_name ? `: ${refund.bank_name}` : ""}{refund.bank_account_last4 ? ` •••• ${refund.bank_account_last4}` : ""}.
    </p>}
    {editable && (!refund.recipient_submitted || editing)
      ? <RecipientForm endpoint={endpoint} previousBank={refund.bank_name}
          onCancel={refund.recipient_submitted ? () => setEditing(false) : undefined}
          onStale={() => void query.refetch()}
          onSaved={(updated) => { client.setQueryData(queryKey, updated); setEditing(false); }} />
      : editable && <button className="min-h-11 underline" type="button" onClick={() => setEditing(true)}>Đổi tài khoản nhận tiền</button>}
    {!refund.recipient_required && !refund.recipient_submitted && refund.status === "pending" &&
      <p>Cửa hàng đang xử lý khoản hoàn này. Bạn không cần nhập thông tin tại đây.</p>}
  </section>;
}
