"use client";

import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { PageHeader, SectionCard } from "@/components/admin/AdminUI";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";

type ConnectionStatus = {
  enabled: boolean;
  account: { bank_name: string; account_holder: string; last_four: string } | null;
};

const endpoint = "/admin/payments/sepay-bank-hub";
const buttonClass = "rounded-lg border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50";

function BankHubConnection({ tenantId }: { tenantId: string }) {
  const [hostedLink, setHostedLink] = useState<string | null>(null);
  const status = useQuery({
    queryKey: ["admin", "payments", "sepay-bank-hub", tenantId],
    queryFn: async () => unwrapData<ConnectionStatus>((await api.get(endpoint)).data),
    refetchInterval: ({ state }) => hostedLink && !state.data?.account ? 6000 : false,
    retry: false,
  });
  const link = useMutation({
    mutationFn: async () =>
      unwrapData<{ hosted_link_url: string }>((await api.post(`${endpoint}/link`)).data),
    onSuccess: ({ hosted_link_url }) => setHostedLink(hosted_link_url),
  });
  const account = status.data?.account;
  const error = link.error ?? status.error;
  const errorMessage = isAxiosError<{ message?: string }>(error) ? error.response?.data?.message : null;

  return (
    <SectionCard title="SePay Bank Hub sandbox" description="Quản lý tài khoản mẫu MBBank hoặc ACB. Checkout của shop hỗ trợ COD. Shop đã liên kết tài khoản nhận tiền hợp lệ có thể bật thanh toán QR qua SePay.">
      {status.isPending && <p className="text-sm text-slate-600">Đang kiểm tra kết nối…</p>}
      {error && <p role="alert" className="mb-4 text-sm text-red-700">{errorMessage ?? "Không thể kết nối SePay. Vui lòng thử lại."}</p>}
      {status.data?.enabled === false && <p className="text-sm text-slate-600">SePay Bank Hub sandbox chưa được cấu hình trên máy chủ.</p>}
      {account && (
        <div className="mb-4 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <p className="font-semibold">Đã liên kết {account.bank_name} •••• {account.last_four}</p>
          <p>{account.account_holder}</p>
        </div>
      )}
      {hostedLink && !account && (
        <div className="mb-4 space-y-3">
          <iframe src={hostedLink} title="Liên kết tài khoản SePay Bank Hub sandbox" referrerPolicy="no-referrer" className="h-[580px] w-full rounded-xl border border-slate-200" />
          <button type="button" className={buttonClass} onClick={() => setHostedLink(null)}>Đóng cửa sổ liên kết</button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {status.data?.enabled && !account && !hostedLink && (
          <button type="button" className="rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-50" disabled={link.isPending} onClick={() => link.mutate()}>
            {link.isPending ? "Đang tạo phiên liên kết…" : "Kết nối tài khoản ngân hàng"}
          </button>
        )}
        {(status.data?.enabled || status.isError) && (
          <button type="button" className={buttonClass} disabled={status.isFetching} onClick={() => void status.refetch()}>
            Kiểm tra kết nối
          </button>
        )}
      </div>
    </SectionCard>
  );
}

export default function PaymentsPage() {
  const { role, loading, tenantId } = useAdminAccess();

  return (
    <>
      <PageHeader title="Thanh toán" />
      {role === "owner" && tenantId ? <BankHubConnection key={tenantId} tenantId={tenantId} /> : (
        <p className="text-sm text-slate-600">{loading ? "Đang tải cửa hàng…" : "Chỉ chủ cửa hàng có quyền kết nối tài khoản ngân hàng."}</p>
      )}
    </>
  );
}
