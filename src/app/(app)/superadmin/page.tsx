"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, ArrowRight, CreditCard, Layers, RefreshCw, Store, Users, type LucideIcon } from "lucide-react";
import api from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import { queryKeys } from "@/lib/queries";
import { toast } from "sonner";

type PlanFeeMonth = { month: string; amount: number };

interface DashboardData {
  metrics: {
    total_tenants: number;
    active_tenants: number;
    suspended_tenants: number;
    total_users: number;
    total_super_admins: number;
    total_plans: number;
    active_subscriptions: number;
  };
  recent_tenants: Array<{
    id: string;
    status: string;
    created_at: string;
    store_name?: string | null;
    data?: { store_name?: string | null } | null;
    domains: Array<{ domain: string }>;
    users: Array<{ name: string; email: string }>;
    active_subscription?: { plan?: { name: string; price: number } };
  }>;
  plan_breakdown: Array<{
    id: number;
    name: string;
    slug: string;
    price: number;
    subscriptions_count: number;
  }>;
  plan_fees?: { months: PlanFeeMonth[] };
}

const FOCUS = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sa-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--sa-bg)]";
const PANEL = "rounded-lg border border-[color:var(--sa-border)] bg-[var(--sa-panel)]";
const BTN = `inline-flex min-h-11 items-center justify-center gap-2 rounded-md bg-[var(--sa-accent)] px-4 text-sm font-semibold text-[var(--sa-on-accent)] transition-colors hover:bg-[var(--sa-accent-strong)] disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS}`;
const LNK = `inline-flex min-h-11 items-center gap-1 rounded-md px-2 text-sm font-medium text-[var(--sa-accent)] transition-colors hover:text-[var(--sa-accent-strong)] ${FOCUS}`;
const TH = "px-4 py-3 text-xs font-semibold uppercase tracking-wider text-[var(--sa-muted)]";
const MUTED = "text-[var(--sa-muted)]";
const fmt = (value?: number | null) => Number(value ?? 0).toLocaleString("vi-VN");
const fmtPrice = (value: number) => `${Number(value || 0).toLocaleString("vi-VN")} đ`;
const compactFee = new Intl.NumberFormat("vi-VN", { notation: "compact", maximumFractionDigits: 1 });
const formatFee = (amount: number) => `${fmt(amount)} ₫`;
const monthLabel = (month: string) => `${month.slice(5, 7)}/${month.slice(0, 4)}`;

function PlanFees({ months }: { months: PlanFeeMonth[] }) {
  const current = months.at(-1);
  if (!current) return null;

  const amounts = months.map(({ amount }) => amount);
  const min = Math.min(0, ...amounts);
  const max = Math.max(min === 0 ? 1 : 0, ...amounts);
  const range = max - min;
  const zero = (max / range) * 100;

  return (
    <section className="space-y-3" aria-labelledby="plan-fees-title" aria-describedby="plan-fees-note">
      <div className={`${PANEL} flex flex-wrap items-start justify-between gap-2 p-4 sm:p-5`}>
        <div>
          <h2 id="plan-fees-title" className="text-sm font-semibold">Phí gói ghi nhận trong tháng (mô phỏng)</h2>
          <p className={`mt-1 text-xs ${MUTED}`}>{monthLabel(current.month)}</p>
          <p className="mt-2 text-3xl font-semibold tabular-nums tracking-tight">{formatFee(current.amount)}</p>
        </div>
        <Link href="/superadmin/invoices" className={LNK}>Xem hóa đơn nền tảng</Link>
      </div>

      <figure className={`${PANEL} p-4 sm:p-5`} aria-labelledby="plan-fees-chart-title">
        <figcaption>
          <h2 id="plan-fees-chart-title" className="text-base font-semibold">Phí gói ghi nhận theo tháng (mô phỏng)</h2>
          <p className={`mt-1 text-xs ${MUTED}`}>6 tháng gần nhất · VND</p>
        </figcaption>
        <ul role="list" className="relative mt-4 grid grid-cols-6 gap-x-1 sm:gap-x-3">
          {months.map(({ month, amount }) => {
            const top = ((max - Math.max(amount, 0)) / range) * 100;
            const height = (Math.abs(amount) / range) * 100;

            return (
              <li key={month} className="min-w-0 text-center">
                <div aria-hidden="true" className="relative h-24 sm:h-36">
                  <span className="absolute inset-x-0 border-t border-dashed border-[color:var(--sa-border)]" style={{ top: `${zero}%` }} />
                  {amount !== 0 ? (
                    <span className="absolute inset-x-[18%] rounded-sm bg-[var(--sa-accent)]" style={{ top: `${top}%`, height: `${height}%` }} />
                  ) : null}
                </div>
                <span aria-hidden="true" className="mt-2 block break-words text-xs font-semibold tabular-nums">{compactFee.format(amount)}</span>
                <span aria-hidden="true" className={`mt-0.5 block text-[10px] tabular-nums sm:text-xs ${MUTED}`}>{monthLabel(month)}</span>
                <span className="sr-only">{monthLabel(month)}: {formatFee(amount)}</span>
              </li>
            );
          })}
        </ul>
        <p id="plan-fees-note" className={`mt-3 text-xs leading-5 ${MUTED}`}>Mọi khoản trong biểu đồ đều là giao dịch mô phỏng (sandbox), không phải doanh thu thật.</p>
      </figure>
    </section>
  );
}

function Kpi({ label, value, hint, icon: Icon }: { label: string; value: string; hint: string; icon: LucideIcon }) {
  return (
    <div className={`${PANEL} p-4`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-[var(--sa-muted)]">{label}</p>
        <Icon aria-hidden="true" className="h-4 w-4 shrink-0 text-[var(--sa-accent)]" />
      </div>
      <p className="mt-2 text-3xl font-semibold tabular-nums tracking-tight">{value}</p>
      <p className="mt-1 text-xs leading-5 text-[var(--sa-muted)]">{hint}</p>
    </div>
  );
}

function Status({ status }: { status: string }) {
  const on = status === "active";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium ${on ? "border-[color:var(--sa-accent)] text-[var(--sa-accent)]" : "border-[color:var(--sa-danger)] text-[var(--sa-danger)]"}`}>
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${on ? "bg-[var(--sa-accent)]" : "bg-[var(--sa-danger)]"}`} />
      {on ? "Hoạt động" : "Tạm khóa"}
    </span>
  );
}

export default function SuperAdminDashboardPage() {
  const dashboardQuery = useQuery({
    queryKey: queryKeys.superadminDashboard,
    queryFn: async () => unwrapData<DashboardData>((await api.get("/superadmin/dashboard")).data),
  });
  const data: DashboardData | null = dashboardQuery.data ?? null;
  const loading = dashboardQuery.isLoading;
  const apiMessage = (dashboardQuery.error as { response?: { data?: { message?: string } } } | null)?.response?.data?.message;

  useEffect(() => {
    if (!dashboardQuery.isError || !dashboardQuery.data) return;
    toast.error(apiMessage || "Không thể tải dữ liệu Super Admin Dashboard");
  }, [dashboardQuery.isError, apiMessage, dashboardQuery.data]);

  const metrics = data?.metrics;
  const recent = data?.recent_tenants ?? [];
  const plans = data?.plan_breakdown ?? [];
  const active = Number(metrics?.active_tenants ?? 0);
  const suspended = Number(metrics?.suspended_tenants ?? 0);
  const statusTotal = active + suspended;
  const share = statusTotal ? (active / statusTotal) * 100 : 0;
  const maxPlan = Math.max(1, ...plans.map((plan) => plan.subscriptions_count));

  return (
    <div className="space-y-4 sm:space-y-6">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 space-y-1">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--sa-accent)]">Super Admin</p>
            <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">Tổng quan nền tảng</h1>
            <p className={`text-sm ${MUTED}`}>Giám sát cửa hàng, tài khoản và gói dịch vụ.</p>
          </div>
          <button type="button" onClick={() => void dashboardQuery.refetch()} disabled={dashboardQuery.isFetching} className={`${BTN} self-start shrink-0`}>
            <RefreshCw aria-hidden="true" className={`h-4 w-4 ${dashboardQuery.isFetching ? "animate-spin motion-reduce:animate-none" : ""}`} />
            {dashboardQuery.isFetching ? "Đang làm mới" : "Làm mới"}
          </button>
        </header>

        {loading ? (
          <div className="space-y-4 sm:space-y-6" role="status" aria-live="polite">
            <span className="sr-only">Đang tải dữ liệu tổng quan</span>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {[0, 1, 2, 3].map((item) => (
                <div key={item} className={`${PANEL} h-28 animate-pulse motion-reduce:animate-none`} />
              ))}
            </div>
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6">
              <div className={`${PANEL} h-72 animate-pulse motion-reduce:animate-none lg:col-span-2`} />
              <div className="flex flex-col gap-4 lg:gap-6">
                <div className={`${PANEL} h-40 animate-pulse motion-reduce:animate-none`} />
                <div className={`${PANEL} h-40 animate-pulse motion-reduce:animate-none`} />
              </div>
            </div>
          </div>
        ) : !data ? (
          <div className={`${PANEL} p-4 sm:p-6`} role="alert">
            <div className="flex items-start gap-3">
              <AlertTriangle aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-[var(--sa-danger)]" />
              <div className="space-y-1">
                <h2 className="text-base font-semibold">Không tải được tổng quan</h2>
                <p className={`text-sm ${MUTED}`}>{apiMessage || "Vui lòng kiểm tra kết nối và thử lại."}</p>
              </div>
            </div>
            <button type="button" onClick={() => void dashboardQuery.refetch()} className={`${BTN} mt-4`}>
              <RefreshCw aria-hidden="true" className="h-4 w-4" />
              Thử lại
            </button>
          </div>
        ) : (
          <>
            <section aria-label="Chỉ số chính" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <Kpi label="Tổng cửa hàng" value={fmt(metrics?.total_tenants)} hint={`${fmt(active)} hoạt động · ${fmt(suspended)} tạm khóa`} icon={Store} />
              <Kpi label="Người dùng" value={fmt(metrics?.total_users)} hint={`Bao gồm ${fmt(metrics?.total_super_admins)} super admin`} icon={Users} />
              <Kpi label="Cửa hàng có gói" value={fmt(metrics?.active_subscriptions)} hint="Có gói đang hoạt động" icon={CreditCard} />
              <Kpi label="Gói cước" value={fmt(metrics?.total_plans)} hint="Gói dịch vụ đã tạo" icon={Layers} />
            </section>

            <PlanFees months={data.plan_fees?.months ?? []} />

            <section className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6">
              <div className={`${PANEL} p-4 sm:p-5 lg:col-span-2`}>
                <div className="mb-4 flex items-center justify-between gap-3">
                  <h2 className="text-base font-semibold">Cửa hàng mới</h2>
                  <Link href="/superadmin/tenants" className={LNK}>
                    Xem tất cả
                    <ArrowRight aria-hidden="true" className="h-4 w-4" />
                  </Link>
                </div>
                {recent.length > 0 ? (
                  <div className={`overflow-x-auto rounded-md border border-[color:var(--sa-border)] ${FOCUS}`} tabIndex={0} role="region" aria-label="Bảng cửa hàng mới">
                    <table className="w-full min-w-[620px] border-collapse text-left text-sm">
                      <thead>
                        <tr className="border-b border-[color:var(--sa-border)]">
                          <th scope="col" className={TH}>Cửa hàng</th>
                          <th scope="col" className={TH}>Domain</th>
                          <th scope="col" className={TH}>Gói cước</th>
                          <th scope="col" className={`${TH} text-right`}>Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody>
                        {recent.map((tenant) => {
                          const storeName = tenant.store_name?.trim() || tenant.data?.store_name?.trim();
                          const label = storeName || tenant.domains?.[0]?.domain?.trim() || tenant.id;

                          return (
                            <tr key={tenant.id} className="border-b border-[color:var(--sa-border)] last:border-0">
                              <td className="px-4 py-3">
                                <Link
                                  href={`/superadmin/tenants/${encodeURIComponent(tenant.id)}`}
                                  title={label}
                                  className="block min-h-11 max-w-[220px] truncate rounded py-3 text-sm font-medium leading-5 text-[var(--sa-accent)] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sa-accent)]"
                                >
                                  {label}
                                </Link>
                                {tenant.users?.[0] ? (
                                  <span className={`mt-0.5 block max-w-[220px] truncate text-xs ${MUTED}`}>{tenant.users[0].name || tenant.users[0].email}</span>
                                ) : null}
                              </td>
                              <td className={`px-4 py-3 ${MUTED}`}>
                                <span className="block max-w-[180px] truncate">{tenant.domains?.[0]?.domain || "Chưa gắn domain"}</span>
                              </td>
                              <td className="px-4 py-3">{tenant.active_subscription?.plan?.name || "Chưa gán"}</td>
                              <td className="px-4 py-3 text-right"><Status status={tenant.status} /></td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className={`py-6 text-sm ${MUTED}`}>Chưa có cửa hàng nào.</p>
                )}
              </div>

              <div className="flex flex-col gap-4 lg:gap-6">
                <div className={`${PANEL} p-4 sm:p-5`}>
                  <h2 className="text-base font-semibold">Trạng thái cửa hàng</h2>
                  <p className={`mt-1 text-xs ${MUTED}`}>Tổng {fmt(metrics?.total_tenants)} cửa hàng</p>
                  {statusTotal > 0 ? (
                    <>
                      <div aria-hidden="true" className="mt-3 flex h-3 w-full overflow-hidden rounded-full bg-[var(--sa-panel-raised)]">
                        <div className="h-full bg-[var(--sa-accent)] transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${share}%` }} />
                        <div className="h-full bg-[var(--sa-danger)] transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${100 - share}%` }} />
                      </div>
                      <dl className="mt-3 grid grid-cols-2 gap-2">
                        <div className="rounded-md bg-[var(--sa-panel-raised)] px-3 py-2">
                          <dt className={`flex items-center gap-2 text-xs ${MUTED}`}>
                            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--sa-accent)]" />
                            Hoạt động
                          </dt>
                          <dd className="mt-0.5 text-lg font-semibold tabular-nums">{fmt(active)}</dd>
                        </div>
                        <div className="rounded-md bg-[var(--sa-panel-raised)] px-3 py-2">
                          <dt className={`flex items-center gap-2 text-xs ${MUTED}`}>
                            <span aria-hidden="true" className="h-2 w-2 rounded-full bg-[var(--sa-danger)]" />
                            Tạm khóa
                          </dt>
                          <dd className="mt-0.5 text-lg font-semibold tabular-nums">{fmt(suspended)}</dd>
                        </div>
                      </dl>
                    </>
                  ) : (
                    <p className={`mt-3 text-sm ${MUTED}`}>Chưa có dữ liệu trạng thái cửa hàng.</p>
                  )}
                </div>

                <div className={`${PANEL} p-4 sm:p-5`}>
                  <div className="flex items-center justify-between gap-3">
                    <h2 className="text-base font-semibold">Phân bố gói cước</h2>
                    <Link href="/superadmin/plans" className={LNK}>
                      Quản lý
                      <ArrowRight aria-hidden="true" className="h-4 w-4" />
                    </Link>
                  </div>
                  {plans.length > 0 ? (
                    <ul className="mt-4 space-y-3">
                      {plans.map((plan) => (
                        <li key={plan.id} className="space-y-1.5">
                          <div className="flex items-baseline justify-between gap-2">
                            <span className="truncate text-sm font-medium">{plan.name}</span>
                            <span className={`shrink-0 text-sm tabular-nums ${MUTED}`}>
                              <span className="font-semibold text-[var(--sa-text)]">{fmt(plan.subscriptions_count)}</span> cửa hàng
                            </span>
                          </div>
                          <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-[var(--sa-panel-raised)]">
                            <div className="h-full rounded-full bg-[var(--sa-accent)]" style={{ width: `${Math.round((plan.subscriptions_count / maxPlan) * 100)}%` }} />
                          </div>
                          <p className={`text-xs ${MUTED}`}>{fmtPrice(plan.price)} / tháng</p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className={`mt-4 text-sm ${MUTED}`}>Chưa có gói cước nào.</p>
                  )}
                </div>
              </div>
            </section>
          </>
        )}
    </div>
  );
}
