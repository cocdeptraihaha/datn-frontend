'use client';

import { use, type ReactNode } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { AlertCircle, ArrowLeft, CreditCard, Globe2, Loader2, Package, RefreshCw, Store } from 'lucide-react';
import api from '@/lib/api';
import { unwrapData, unwrapMeta } from '@/lib/apiEnvelope';

type TenantUser = { id: string | number; name?: string | null; email?: string | null; pivot?: { role?: string | null } | null };
type TenantDomain = { id: string | number; domain?: string | null; created_at?: string | null };
type TenantSubscription = { id: string | number; status?: string | null; starts_at?: string | null; ends_at?: string | null; plan?: { name?: string | null } | null };
type TenantDetail = {
  id: string | number;
  status?: string | null;
  store_name?: string | null;
  data?: { store_name?: string | null } | null;
  domains?: TenantDomain[] | null;
  users?: TenantUser[] | null;
  subscriptions?: TenantSubscription[] | null;
};
type TenantStats = { products_count?: number | null; orders_count?: number | null } | null;

const STATUS_LABELS: Record<string, string> = {
  active: 'Đang hoạt động',
  suspended: 'Tạm ngưng',
  inactive: 'Ngừng hoạt động',
  pending: 'Chờ duyệt',
  trial: 'Dùng thử',
};
const DANGER_STATUSES = new Set(['suspended', 'inactive', 'blocked', 'cancelled', 'expired', 'past_due']);
const dateFormatter = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' });
const countFormatter = new Intl.NumberFormat('vi-VN');
const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sa-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--sa-panel)]';

function statusLabel(status?: string | null): string {
  const key = (status ?? '').trim().toLowerCase();
  if (!key) return 'Chưa xác định';
  return STATUS_LABELS[key] ?? (status ?? '').trim();
}

function StatusBadge({ status }: { status?: string | null }) {
  const key = (status ?? '').trim().toLowerCase();
  const tone =
    key === 'active'
      ? 'border-[var(--sa-accent)] text-[var(--sa-accent)]'
      : DANGER_STATUSES.has(key)
        ? 'border-[var(--sa-danger)] text-[var(--sa-danger)]'
        : 'border-[var(--sa-border)] text-[var(--sa-muted)]';
  return (
    <span className={`inline-flex shrink-0 items-center rounded-full border px-2 py-0.5 text-xs font-medium ${tone}`}>
      {statusLabel(status)}
    </span>
  );
}

function formatDate(value?: string | null): string {
  if (!value) return 'Chưa có';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'Không hợp lệ' : dateFormatter.format(date);
}

function formatCount(value?: number | null): string {
  return typeof value === 'number' && Number.isFinite(value) ? countFormatter.format(value) : '—';
}

function asArray<T>(value?: T[] | null): T[] {
  return Array.isArray(value) ? value : [];
}

function isNotFound(error: unknown): boolean {
  return (error as { response?: { status?: number } } | null)?.response?.status === 404;
}

function latestActiveSubscription(subscriptions: TenantSubscription[]): TenantSubscription | null {
  return subscriptions
    .filter((item) => (item.status ?? '').trim().toLowerCase() === 'active')
    .reduce<TenantSubscription | null>((best, item) => {
      if (!best) return item;
      const previous = Number(best.id);
      const next = Number(item.id);
      if (!Number.isFinite(previous) || !Number.isFinite(next)) return item;
      return next >= previous ? item : best;
    }, null);
}

async function fetchTenantDetail(tenantId: string) {
  const response = await api.get(`/superadmin/tenants/${encodeURIComponent(tenantId)}`);
  const tenant = unwrapData<TenantDetail | null>(response.data) ?? null;
  const meta = unwrapMeta(response.data);
  const stats = (meta?.stats as TenantStats | undefined) ?? null;
  return { tenant, stats };
}

function Card({
  id,
  title,
  icon,
  className,
  children,
}: {
  id: string;
  title: string;
  icon: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className={`rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel)] p-4 sm:p-5 ${className ?? ''}`}
    >
      <h2 id={id} className="flex items-center gap-2 text-sm font-semibold text-[var(--sa-text)]">
        <span className="flex size-7 items-center justify-center rounded-lg bg-[var(--sa-panel-raised)] text-[var(--sa-accent)]">
          {icon}
        </span>
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-sm">{children}</div>
    </section>
  );
}

function EmptyText({ children }: { children: ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed border-[var(--sa-border)] px-3 py-3 text-sm text-[var(--sa-muted)]">
      {children}
    </p>
  );
}

function ErrorPanel({ error, onRetry, retrying }: { error: unknown; onRetry: () => void; retrying: boolean }) {
  const notFound = isNotFound(error);
  return (
    <div role="alert" className="rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel)] p-4 sm:p-5">
      <div className="flex items-start gap-2">
        <AlertCircle className="mt-0.5 size-5 shrink-0 text-[var(--sa-danger)]" aria-hidden="true" />
        <div className="space-y-1">
          <p className="text-sm font-semibold">
            {notFound ? 'Không tìm thấy cửa hàng' : 'Không tải được thông tin cửa hàng'}
          </p>
          <p className="text-sm text-[var(--sa-muted)]">
            {notFound ? 'Cửa hàng không tồn tại hoặc đã bị xoá.' : 'Đã xảy ra lỗi khi tải dữ liệu. Vui lòng thử lại.'}
          </p>
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {notFound ? null : (
          <button
            type="button"
            onClick={onRetry}
            disabled={retrying}
            className={`inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-3 py-1.5 text-sm font-medium disabled:opacity-60 ${FOCUS_RING}`}
          >
            <RefreshCw className={`size-4 ${retrying ? 'motion-safe:animate-spin' : ''}`} aria-hidden="true" />
            Thử lại
          </button>
        )}
      </div>
    </div>
  );
}

function TenantContent({ tenant, stats }: { tenant: TenantDetail; stats: TenantStats }) {
  const domains = asArray(tenant.domains);
  const owners = asArray(tenant.users).filter((user) => user.pivot?.role === 'owner');
  const current = latestActiveSubscription(asArray(tenant.subscriptions));

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <Card id="tenant-overview" title="Cửa hàng" icon={<Store className="size-4" aria-hidden="true" />} className="sm:col-span-2">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={tenant.status} />
        </div>
        <details className="rounded-lg border border-[var(--sa-border)] bg-[var(--sa-panel-raised)] px-3 py-2">
          <summary className={`flex min-h-11 cursor-pointer items-center justify-center text-center text-xs font-medium text-[var(--sa-muted)] ${FOCUS_RING}`}>
            Mã định danh kỹ thuật
          </summary>
          <p className="mt-2 break-all font-mono text-xs">{String(tenant.id ?? '—')}</p>
        </details>
      </Card>

      <Card id="tenant-domains-owners" title="Tên miền & chủ sở hữu" icon={<Globe2 className="size-4" aria-hidden="true" />}>
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--sa-muted)]">Tên miền</p>
          {domains.length === 0 ? (
            <EmptyText>Chưa có tên miền nào.</EmptyText>
          ) : (
            <ul className="space-y-2">
              {domains.map((domain) => (
                <li key={String(domain.id)} className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
                  <p className="break-all font-mono text-xs sm:text-sm">
                    {domain.domain?.trim() || 'Không có dữ liệu tên miền'}
                  </p>
                  <p className="mt-0.5 text-xs text-[var(--sa-muted)]">Tạo lúc: {formatDate(domain.created_at)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-[var(--sa-muted)]">Chủ sở hữu</p>
          {owners.length === 0 ? (
            <EmptyText>Chưa có chủ sở hữu được gán.</EmptyText>
          ) : (
            <ul className="space-y-2">
              {owners.map((owner) => {
                const name = owner.name?.trim() || null;
                const email = owner.email?.trim() || null;
                return (
                  <li key={String(owner.id)} className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
                    <p className="break-words text-sm font-medium">{name ?? email ?? 'Không có thông tin'}</p>
                    {name && email ? (
                      <p className="mt-0.5 break-all text-xs text-[var(--sa-muted)]">{email}</p>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </Card>

      <Card id="tenant-subscription" title="Gói dịch vụ hiện tại" icon={<CreditCard className="size-4" aria-hidden="true" />}>
        {current ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <p className="break-words text-base font-semibold">{current.plan?.name?.trim() || 'Chưa rõ tên gói'}</p>
              <StatusBadge status={current.status} />
            </div>
            <dl className="grid grid-cols-2 gap-2">
              <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
                <dt className="text-xs text-[var(--sa-muted)]">Bắt đầu</dt>
                <dd className="mt-0.5 text-sm">{formatDate(current.starts_at)}</dd>
              </div>
              <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-2">
                <dt className="text-xs text-[var(--sa-muted)]">Hết hạn</dt>
                <dd className="mt-0.5 text-sm">{formatDate(current.ends_at)}</dd>
              </div>
            </dl>
          </div>
        ) : (
          <EmptyText>Chưa có gói đang hoạt động.</EmptyText>
        )}
      </Card>

      <Card id="tenant-metrics" title="Số liệu" icon={<Package className="size-4" aria-hidden="true" />}>
        <dl className="grid grid-cols-2 gap-2">
          <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-3">
            <dt className="text-xs text-[var(--sa-muted)]">Sản phẩm</dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums">{formatCount(stats?.products_count)}</dd>
          </div>
          <div className="rounded-lg bg-[var(--sa-panel-raised)] px-3 py-3">
            <dt className="text-xs text-[var(--sa-muted)]">Đơn hàng</dt>
            <dd className="mt-1 text-xl font-semibold tabular-nums">{formatCount(stats?.orders_count)}</dd>
          </div>
        </dl>
      </Card>
    </div>
  );
}

export default function SuperAdminTenantDetailPage({ params }: { params: Promise<{ tenantId: string }> }) {
  const { tenantId } = use(params);
  const { data, error, isLoading, isError, isFetching, refetch } = useQuery({
    queryKey: ['superadmin', 'tenants', 'detail', tenantId],
    queryFn: () => fetchTenantDetail(tenantId),
    enabled: Boolean(tenantId),
  });

  const tenant = data?.tenant ?? null;
  const displayName = tenant
    ? tenant.store_name?.trim() ||
      tenant.data?.store_name?.trim() ||
      asArray(tenant.domains).find((domain) => domain.domain?.trim())?.domain?.trim() ||
      String(tenant.id ?? '—')
    : null;

  return (
    <div className="mx-auto w-full max-w-5xl space-y-4 font-sans text-[var(--sa-text)]">
      <Link
        href="/superadmin/tenants"
        className={`inline-flex min-h-11 items-center justify-center gap-1.5 text-sm font-medium text-[var(--sa-muted)] transition hover:text-[var(--sa-text)] ${FOCUS_RING}`}
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Danh sách cửa hàng
      </Link>

      <header className="space-y-1">
        <h1 className="text-xl font-semibold sm:text-2xl">{displayName ?? 'Chi tiết cửa hàng'}</h1>
      </header>

      {isLoading ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel)] px-4 py-5 text-sm text-[var(--sa-muted)]"
        >
          <Loader2 className="size-4 motion-safe:animate-spin" aria-hidden="true" />
          Đang tải thông tin cửa hàng…
        </div>
      ) : isError ? (
        <ErrorPanel
          error={error}
          onRetry={() => {
            void refetch();
          }}
          retrying={isFetching}
        />
      ) : data?.tenant ? (
        <TenantContent tenant={data.tenant} stats={data.stats} />
      ) : (
        <div
          role="status"
          aria-live="polite"
          className="rounded-xl border border-[var(--sa-border)] bg-[var(--sa-panel)] px-4 py-5 text-sm text-[var(--sa-muted)]"
        >
          Không có dữ liệu cửa hàng.
        </div>
      )}
    </div>
  );
}
