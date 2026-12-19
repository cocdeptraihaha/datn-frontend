"use client";

import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  FileBarChart,
  RotateCcw,
  TriangleAlert,
} from "lucide-react";
import { SectionCard } from "@/components/admin/AdminUI";

export type PaymentNavLink = {
  href: string;
  title: string;
  description: string;
  icon: typeof FileBarChart;
};

export function buildPaymentNavLinks({
  isOwnerOrAdmin,
  canViewOrders,
}: {
  isOwnerOrAdmin: boolean;
  canViewOrders: boolean;
}): PaymentNavLink[] {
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
  return links;
}

export default function PaymentsNavigation({
  links,
}: {
  links: PaymentNavLink[];
}) {
  if (links.length === 0) return null;

  return (
    <SectionCard
      title="Nghiệp vụ thanh toán"
      description="Các trang bạn được phép truy cập theo vai trò hiện tại."
    >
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
                  <span className="block text-sm font-semibold text-[var(--app-card-foreground)]">
                    {item.title}
                  </span>
                  <span className="mt-0.5 block text-xs text-[var(--app-muted-foreground)]">
                    {item.description}
                  </span>
                </span>
              </span>
              <ArrowRight
                className="mt-1 h-4 w-4 shrink-0 text-[var(--app-muted-foreground)] transition-colors group-hover:text-[var(--app-primary)]"
                aria-hidden="true"
              />
            </Link>
          );
        })}
      </div>
    </SectionCard>
  );
}
