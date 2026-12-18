"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { ArrowRight, Banknote, FileBarChart, RotateCcw, TriangleAlert } from "lucide-react";
import { PageHeader, SectionCard } from "@/components/admin/AdminUI";
import { useAdminAccess } from "@/components/admin/AdminAccessProvider";
import PaymentNoticesCard from "@/components/admin/PaymentNoticesCard";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";

type ConnectionStatus = {
  enabled: boolean;
  account: { bank_name: string; account_holder: string; last_four: string } | null;
};

const endpoint = "/admin/payments/sepay-bank-hub";
const buttonClass = "rounded-lg border border-[var(--app-border)] px-4 py-2 text-sm font-semibold text-[var(--app-card-foreground)] hover:bg-[var(--app-muted)] disabled:opacity-50";

function BankHubConnection({ tenantId }: { tenantId: string }) {
  const [hostedLink, setHostedLink] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const iframeRef = useRef<HTMLIFrameElement>(null);
  const status = useQuery({
    queryKey: ["admin", "payments", "sepay-bank-hub", tenantId],
    queryFn: async () => unwrapData<ConnectionStatus>((await api.get(endpoint)).data),
    refetchInterval: ({ state }) => hostedLink && !state.data?.account ? 6000 : false,
    retry: false,
  });
  const link = useMutation({
    mutationFn: async () =>
      unwrapData<{ hosted_link_url: string }>((await api.post(`${endpoint}/link`)).data),
    onSuccess: ({ hosted_link_url }) => {
      setNotice(null);
      setHostedLink(hosted_link_url);
    },
  });
  const { refetch } = status;
  const account = status.data?.account;
  const error = link.error ?? status.error;
  const errorMessage = isAxiosError<{ message?: string }>(error) ? error.response?.data?.message : null;

  useEffect(() => {
    if (!hostedLink) return;

    let hostedLinkOrigin: string;
    try {
      hostedLinkOrigin = new URL(hostedLink).origin;
    } catch {
      return;
    }

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== hostedLinkOrigin) return;
      if (event.source !== iframeRef.current?.contentWindow) return;

      const type = event.data?.event;
      if (type === "FINISHED_BANK_ACCOUNT_LINK") {
        setNotice("Đã hoàn tất liên kết. Đang xác minh tài khoản…");
        void refetch();
        return;
      }
      if (type === "BANKHUB_CLOSE_LINK") {
        setHostedLink(null);
        setNotice("Bạn đã đóng cửa sổ liên kết.");
        return;
      }
      if (type === "BANKHUB_SESSION_EXPIRED" || type === "BANKHUB_TOKEN_EXPIRED") {
        setHostedLink(null);
        setNotice("Phiên liên kết đã hết hạn. Vui lòng tạo phiên mới.");
      }
    };

    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, [hostedLink, refetch]);

  return (
    <SectionCard title="SePay Bank Hub sandbox" description="Quản lý tài khoản mẫu MBBank hoặc ACB. Checkout của shop hỗ trợ COD. Shop đã liên kết tài khoản nhận tiền hợp lệ có thể bật thanh toán QR qua SePay.">
      {status.isPending && <p className="text-sm text-[var(--app-muted-foreground)]">Đang kiểm tra kết nối…</p>}
      {error && <p role="alert" className="mb-4 text-sm text-[var(--app-danger)]">{errorMessage ?? "Không thể kết nối SePay. Vui lòng thử lại."}</p>}
      {status.data?.enabled === false && <p className="text-sm text-[var(--app-muted-foreground)]">SePay Bank Hub sandbox chưa được cấu hình trên máy chủ.</p>}
      {account && (
        <div className="mb-4 rounded-xl bg-[var(--app-accent)] px-4 py-3 text-sm text-[var(--app-accent-foreground)]">
          <p className="font-semibold">Đã liên kết {account.bank_name} •••• {account.last_four}</p>
          <p>{account.account_holder}</p>
        </div>
      )}
      {notice && !account && <p role="status" className="mb-4 text-sm text-[var(--app-muted-foreground)]">{notice}</p>}
      {hostedLink && !account && (
        <div className="mb-4 space-y-3">
          <iframe ref={iframeRef} src={hostedLink} title="Liên kết tài khoản SePay Bank Hub sandbox" referrerPolicy="no-referrer" className="h-[580px] w-full rounded-xl border border-[var(--app-border)]" />
          <button
            type="button"
            className={buttonClass}
            onClick={() => {
              setHostedLink(null);
              setNotice("Bạn đã đóng cửa sổ liên kết.");
            }}
          >Đóng cửa sổ liên kết</button>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {status.data?.enabled && !account && !hostedLink && (
          <button type="button" className="rounded-lg bg-[var(--app-primary)] px-4 py-2 text-sm font-semibold text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)] disabled:opacity-50" disabled={link.isPending} onClick={() => link.mutate()}>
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

type PaymentNavLink = {
  href: string;
  title: string;
  description: string;
  icon: typeof FileBarChart;
};

export default function PaymentsPage() {
  const { role, loading, tenantId, can } = useAdminAccess();
  const canViewOrders = can("orders.view");
  const isOwnerOrAdmin = role === "owner" || role === "admin";

  const links: PaymentNavLink[] = [];
  if (isOwnerOrAdmin) {
    links.push({
      href: "/admin/payments/report",
      title: "Báo cáo thanh toán",
      description: "Tổng hợp tiền thực, sandbox, hoàn tiền và COD; xuất CSV.",
      icon: FileBarChart,
    });
  }
  if (canViewOrders) {
    links.push({
      href: "/admin/payments/reconciliations",
      title: "Đối soát thanh toán",
      description: "Giao dịch trùng, muộn, lệch tiền hoặc sai tài khoản.",
      icon: TriangleAlert,
    });
    links.push({
      href: "/admin/payments/refunds",
      title: "Hoàn tiền",
      description: "Yêu cầu hoàn một phần hoặc toàn bộ và xác nhận hoàn thực tế.",
      icon: RotateCcw,
    });
  }
  if (isOwnerOrAdmin) {
    links.push({
      href: "/admin/payments/cod",
      title: "Thu hộ COD",
      description: "Đối soát đã giao, đã thu hộ và tiền shop đã nhận.",
      icon: Banknote,
    });
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Thanh toán"
        description="Quản lý liên kết ngân hàng, đối soát, hoàn tiền, COD và báo cáo thanh toán theo quyền của bạn."
      />

      {links.length > 0 ? (
        <SectionCard title="Nghiệp vụ thanh toán" description="Các trang bạn được phép truy cập theo vai trò hiện tại.">
          <div className="grid gap-3 sm:grid-cols-2">
            {links.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="group flex items-start justify-between gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-4 transition-colors hover:bg-[var(--app-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
                >
                  <span className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[var(--app-accent)] text-[var(--app-accent-foreground)]">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-[var(--app-card-foreground)]">{item.title}</span>
                      <span className="mt-0.5 block text-xs text-[var(--app-muted-foreground)]">{item.description}</span>
                    </span>
                  </span>
                  <ArrowRight className="mt-1 h-4 w-4 shrink-0 text-[var(--app-muted-foreground)] transition-colors group-hover:text-[var(--app-primary)]" aria-hidden="true" />
                </Link>
              );
            })}
          </div>
        </SectionCard>
      ) : null}

      {canViewOrders && tenantId ? <PaymentNoticesCard tenantId={tenantId} enabled={canViewOrders} /> : null}

      {role === "owner" && tenantId ? <BankHubConnection key={tenantId} tenantId={tenantId} /> : (
        <p className="text-sm text-[var(--app-muted-foreground)]">{loading ? "Đang tải cửa hàng…" : "Chỉ chủ cửa hàng có quyền kết nối tài khoản ngân hàng."}</p>
      )}
    </div>
  );
}
