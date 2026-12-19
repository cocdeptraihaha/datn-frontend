"use client";

import type { ComponentProps } from "react";
import Link from "next/link";
import { ArrowRight, Banknote, FlaskConical, History, TriangleAlert } from "lucide-react";
import { AdminCard, StatCard } from "@/components/admin/AdminUI";
import { formatMoney, type DashboardMeasures } from "./dashboard-format";

export default function DashboardSummarySections({
  statCards,
  secondaryCards,
  measures,
  hasIncompleteHistory,
}: {
  statCards: Array<ComponentProps<typeof StatCard>>;
  secondaryCards: Array<ComponentProps<typeof StatCard>>;
  measures: DashboardMeasures | undefined;
  hasIncompleteHistory: boolean;
}) {
  return (
    <>
      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((card) => (
          <StatCard key={card.label} {...card} />
        ))}
      </section>

      <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {secondaryCards.map((card) => (
          <StatCard key={card.label} {...card} />
        ))}
        <AdminCard>
          <div className="flex h-full flex-col justify-between gap-2 p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--app-card-foreground)]">
              <Banknote className="h-4 w-4 text-[var(--app-muted-foreground)]" />
              Đã chuyển khoản (thật)
            </div>
            <p className="text-2xl font-semibold tabular-nums tracking-tight text-[var(--app-card-foreground)]">
              {formatMoney(measures?.bank_received_dong ?? 0)}
            </p>
            <p className="text-xs text-[var(--app-muted-foreground)]">
              Chỉ giao dịch ngân hàng đã xác thực, không gồm sandbox.
            </p>
          </div>
        </AdminCard>
        <AdminCard>
          <div className="flex h-full flex-col justify-between gap-2 p-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-[var(--app-card-foreground)]">
              <FlaskConical className="h-4 w-4 text-[var(--app-muted-foreground)]" />
              Sandbox (không tính thật)
            </div>
            <p className="text-2xl font-semibold tabular-nums tracking-tight text-[var(--app-card-foreground)]">
              {formatMoney(measures?.sandbox_received_dong ?? 0)}
            </p>
            <p className="text-xs text-[var(--app-muted-foreground)]">
              {Number(measures?.sandbox_orders ?? 0).toLocaleString("vi-VN")}{" "}
              đơn QR sandbox, tách khỏi tiền thực thu.
            </p>
          </div>
        </AdminCard>
      </section>

      <section className="grid gap-5 sm:grid-cols-2">
        <AdminCard>
          <div className="flex items-start justify-between gap-3 border-b border-[var(--app-border)] px-5 py-4">
            <div>
              <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--app-card-foreground)]">
                <TriangleAlert className="h-4 w-4 text-[var(--app-warning)]" />
                Đối soát thanh toán cần xử lý
              </h2>
              <p className="mt-0.5 text-xs text-[var(--app-muted-foreground)]">
                Giao dịch trùng/muộn/lệch tiền hoặc sai tài khoản đang chờ.
              </p>
            </div>
            <Link
              href="/admin/payments/reconciliations"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[var(--app-accent-foreground)] hover:text-[var(--app-accent-foreground)]"
            >
              Xem chi tiết
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="p-5">
            <p className="text-3xl font-semibold tabular-nums tracking-tight text-[var(--app-card-foreground)]">
              {Number(measures?.open_reconciliations ?? 0).toLocaleString(
                "vi-VN",
              )}
            </p>
            <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">
              Ngoại lệ đang mở. Đối soát không tự đổi trạng thái đơn hay tự hoàn
              tất đơn.
            </p>
          </div>
        </AdminCard>

        <AdminCard>
          <div className="flex items-start justify-between gap-3 border-b border-[var(--app-border)] px-5 py-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-[var(--app-card-foreground)]">
              <History className="h-4 w-4 text-[var(--app-muted-foreground)]" />
              Dữ liệu lịch sử chưa đầy đủ
            </h2>
          </div>
          <div className="p-5">
            {hasIncompleteHistory ? (
              <ul className="space-y-2 text-xs text-[var(--app-muted-foreground)]">
                <li>
                  <strong className="text-[var(--app-card-foreground)]">
                    {Number(
                      measures?.legacy_unmeasured_orders ?? 0,
                    ).toLocaleString("vi-VN")}
                  </strong>{" "}
                  đơn cũ không có mốc xác nhận/bàn giao — không đưa vào doanh
                  thu bàn giao.
                </li>
                <li>
                  <strong className="text-[var(--app-card-foreground)]">
                    {Number(
                      measures?.undated_delivered_orders ?? 0,
                    ).toLocaleString("vi-VN")}
                  </strong>{" "}
                  đơn đã giao nhưng thiếu mốc bàn giao — đo chưa đầy đủ.
                </li>
              </ul>
            ) : (
              <p className="text-xs text-[var(--app-muted-foreground)]">
                Không có đơn lịch sử thiếu mốc trong cửa hàng.
              </p>
            )}
            <p className="mt-3 text-[11px] text-[var(--app-muted-foreground)]">
              Thuế:{" "}
              {measures?.tax_status === "unconfigured"
                ? "chưa cấu hình hồ sơ thuế"
                : measures?.tax_status}
            </p>
          </div>
        </AdminCard>
      </section>
    </>
  );
}
