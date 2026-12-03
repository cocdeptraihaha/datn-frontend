'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Loader2, RefreshCw, ShieldAlert, Store } from 'lucide-react';
import { TablePagination } from '@/components/admin/TablePagination';
import { adminPageInfo, adminRows, useSuperadminListQuery } from '@/lib/queries';

type FilterValue = 'all' | 'active' | 'expiring' | 'expired';

type SubscriptionRow = {
  id: number;
  status: string;
  starts_at: string | null;
  expires_at: string | null;
  tenant: { id: string; name: string } | null;
  plan: { id: number; name: string } | null;
};

const PER_PAGE = 15;

const FILTER_OPTIONS: ReadonlyArray<{ value: FilterValue; label: string }> = [
  { value: 'all', label: 'Tất cả' },
  { value: 'active', label: 'Đang hoạt động' },
  { value: 'expiring', label: 'Sắp hết hạn trong 7 ngày' },
  { value: 'expired', label: 'Đã hết hạn' },
];

const STATUS_LABELS: Record<string, string> = {
  active: 'Đang hoạt động',
  trialing: 'Đang dùng thử',
  expired: 'Đã hết hạn',
  cancelled: 'Đã hủy',
  suspended: 'Tạm ngưng',
  past_due: 'Quá hạn thanh toán',
};

const STATUS_STYLES: Record<string, string> = {
  active: 'border-[color:var(--sa-accent)] bg-[var(--sa-panel-raised)] text-[var(--sa-accent)]',
  trialing: 'border-[color:var(--sa-warning)] bg-[var(--sa-panel-raised)] text-[var(--sa-warning)]',
  expired: 'border-[color:var(--sa-danger)] bg-[var(--sa-panel-raised)] text-[var(--sa-danger)]',
  cancelled: 'border-[color:var(--sa-danger)] bg-[var(--sa-panel-raised)] text-[var(--sa-danger)]',
  suspended: 'border-[color:var(--sa-warning)] bg-[var(--sa-panel-raised)] text-[var(--sa-warning)]',
  past_due: 'border-[color:var(--sa-warning)] bg-[var(--sa-panel-raised)] text-[var(--sa-warning)]',
};

const UNKNOWN_STATUS_LABEL = 'Không xác định';
const UNKNOWN_STATUS_STYLE = 'border-[color:var(--sa-border)] bg-[var(--sa-panel-raised)] text-[var(--sa-muted)]';

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sa-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--sa-panel)]';
const SECONDARY_BUTTON =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-[color:var(--sa-border)] bg-[var(--sa-panel)] px-4 text-sm font-medium text-[var(--sa-text)] transition hover:bg-[var(--sa-panel-raised)] disabled:cursor-not-allowed disabled:opacity-60';

const DATE_TIME_FORMATTER = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
});

function formatDateTime(value: string | null, fallback: string): string {
  if (!value) return fallback;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return fallback;
  return DATE_TIME_FORMATTER.format(date);
}

function StatusBadge({ status }: { status: string }) {
  const label = STATUS_LABELS[status] ?? UNKNOWN_STATUS_LABEL;
  const style = STATUS_STYLES[status] ?? UNKNOWN_STATUS_STYLE;
  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium ${style}`}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </span>
  );
}

export default function SuperadminSubscriptionsPage() {
  const [filter, setFilter] = useState<FilterValue>('all');
  const [page, setPage] = useState(1);
  const [planId, setPlanId] = useState('');

  const plansQuery = useSuperadminListQuery('plans');
  const planOptions = adminRows<{ id: number; name: string }>(plansQuery.data);

  const activeFilter = filter === 'all' ? undefined : filter;
  const { data, isLoading, isFetching, isError, refetch } = useSuperadminListQuery(
    'subscriptions',
    {
      page,
      per_page: PER_PAGE,
      ...(activeFilter ? { filter: activeFilter } : {}),
      ...(planId ? { plan_id: planId } : {}),
    },
  );

  const rows = adminRows<SubscriptionRow>(data);
  const info = adminPageInfo(data);
  const isInitialLoading = isLoading && rows.length === 0;
  const emptyMessage =
    filter === 'all' && planId === ''
      ? 'Chưa có đăng ký gói nào.'
      : 'Không có đăng ký nào phù hợp với bộ lọc đã chọn.';

  function handleFilterChange(next: FilterValue) {
    setFilter(next);
    setPage(1);
  }

  function handlePlanChange(next: string) {
    setPlanId(next);
    setPage(1);
  }

  return (
    <section className="mx-auto w-full max-w-6xl space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold text-[var(--sa-text)]">Đăng ký gói</h1>
          <p className="mt-1 text-sm text-[var(--sa-muted)]">
            Theo dõi gói dịch vụ, trạng thái và thời hạn của từng cửa hàng.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          aria-label="Làm mới danh sách đăng ký gói"
          className={`${SECONDARY_BUTTON} ${FOCUS_RING}`}
        >
          {isFetching ? (
            <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
          ) : (
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
          )}
          Làm mới
        </button>
      </div>

      <div className="flex flex-col gap-1">
        <label htmlFor="plan-filter" className="text-sm font-medium text-[var(--sa-text)]">
          Gói cước
        </label>
        <select
          id="plan-filter"
          value={planId}
          onChange={(event) => handlePlanChange(event.target.value)}
          disabled={plansQuery.isLoading}
          aria-busy={plansQuery.isLoading}
          className={`min-h-11 w-full rounded-xl border border-[color:var(--sa-border)] bg-[var(--sa-panel)] px-3 text-sm text-[var(--sa-text)] sm:w-64 ${FOCUS_RING}`}
        >
          <option value="">Tất cả gói</option>
          {planOptions.map((plan) => (
            <option key={plan.id} value={String(plan.id)}>
              {plan.name}
            </option>
          ))}
        </select>
        {plansQuery.isLoading ? (
          <p className="text-xs text-[var(--sa-muted)]">Đang tải danh sách gói cước…</p>
        ) : plansQuery.isError ? (
          <p role="status" className="text-xs text-[var(--sa-danger)]">Không tải được danh sách gói cước.</p>
        ) : null}
      </div>
      <div role="group" aria-label="Lọc theo trạng thái" className="flex flex-wrap gap-2">
        {FILTER_OPTIONS.map((option) => {
          const isActive = filter === option.value;
          return (
            <button
              key={option.value}
              type="button"
              aria-pressed={isActive}
              onClick={() => handleFilterChange(option.value)}
              className={`inline-flex min-h-11 items-center rounded-full border px-3.5 text-sm font-medium transition ${FOCUS_RING} ${
                isActive
                  ? 'border-[color:var(--sa-accent)] bg-[var(--sa-accent)] text-[var(--sa-on-accent)]'
                  : 'border-[color:var(--sa-border)] bg-[var(--sa-panel)] text-[var(--sa-text)] hover:bg-[var(--sa-panel-raised)]'
              }`}
            >
              {option.label}
            </button>
          );
        })}
      </div>

      {isError ? (
        <div role="alert" className="rounded-2xl border border-[color:var(--sa-danger)] bg-[var(--sa-panel-raised)] p-4 text-sm text-[var(--sa-danger)]">
          <div className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div className="space-y-3">
              <p className="font-medium">Không tải được danh sách đăng ký gói.</p>
              <button
                type="button"
                onClick={() => void refetch()}
                className={`${SECONDARY_BUTTON} border-[color:var(--sa-danger)] bg-[var(--sa-panel-raised)] text-[var(--sa-danger)] hover:bg-[var(--sa-panel)] ${FOCUS_RING}`}
              >
                Thử lại
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-[color:var(--sa-border)] bg-[var(--sa-panel)]">
          <div
            role="region"
            aria-label="Danh sách đăng ký gói"
            tabIndex={0}
            className={`overflow-x-auto ${FOCUS_RING}`}
          >
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <caption className="sr-only">
                Danh sách đăng ký gói dịch vụ của các cửa hàng
              </caption>
              <thead className="bg-[var(--sa-panel-raised)] text-xs uppercase text-[var(--sa-muted)]">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Cửa hàng</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Gói</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Trạng thái</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Bắt đầu</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Hết hạn</th>
                </tr>
              </thead>
              <tbody>
                {isInitialLoading ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-[var(--sa-muted)]">
                      <span role="status" className="inline-flex items-center gap-2">
                        <Loader2 className="h-4 w-4 motion-safe:animate-spin" aria-hidden="true" />
                        Đang tải danh sách đăng ký gói…
                      </span>
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-10 text-center text-[var(--sa-muted)]">
                      {emptyMessage}
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr key={row.id} className="border-b border-[var(--sa-border)] last:border-b-0">
                      <td className="px-4 py-2">
                        {row.tenant ? (
                          <Link
                            href={`/superadmin/tenants/${encodeURIComponent(row.tenant.id)}`}
                            className={`inline-flex min-h-11 items-center gap-2 rounded-lg font-medium text-[var(--sa-accent)] underline-offset-4 hover:underline ${FOCUS_RING}`}
                          >
                            <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
                            <span className="break-words">
                              {row.tenant.name || 'Cửa hàng chưa đặt tên'}
                            </span>
                          </Link>
                        ) : (
                          <span className="inline-flex min-h-11 items-center gap-2 text-[var(--sa-muted)]">
                            <Store className="h-4 w-4 shrink-0" aria-hidden="true" />
                            Chưa gắn cửa hàng
                          </span>
                        )}
                        {row.tenant ? (
                          <div>
                            <Link
                              href={`/superadmin/invoices?tenant_id=${encodeURIComponent(row.tenant.id)}`}
                              className={`mt-1 inline-flex min-h-11 items-center rounded-lg text-sm font-medium text-[var(--sa-accent)] underline-offset-4 hover:underline ${FOCUS_RING}`}
                            >
                              Hóa đơn cửa hàng
                            </Link>
                          </div>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-[var(--sa-text)]">
                        {row.plan?.name?.trim() || 'Chưa gán gói'}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={row.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-[var(--sa-muted)]">
                        {formatDateTime(row.starts_at, '—')}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-[var(--sa-muted)]">
                        {formatDateTime(row.expires_at, 'Không thời hạn')}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {info && rows.length > 0 ? (
            <div>
              <TablePagination
                page={info.page}
                lastPage={info.lastPage}
                perPage={info.perPage}
                total={info.total}
                busy={isFetching}
                itemLabel="đăng ký"
                onPageChange={setPage}
              />
            </div>
          ) : null}
        </div>
      )}
    </section>
  );
}
