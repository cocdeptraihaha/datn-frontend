'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';

import { useAdminAccess } from '@/components/admin/AdminAccessProvider';
import api from '@/lib/api';
import { unwrapData } from '@/lib/apiEnvelope';
import { useAccessToken } from '@/lib/useAccessToken';

type SubscriptionStatus =
  | 'active'
  | 'trialing'
  | 'expired'
  | 'past_due'
  | 'cancelled'
  | 'suspended'
  | 'none';

type SubscriptionPlan = {
  name?: string | null;
  price?: number | string | null;
  interval?: string | null;
};

type Subscription = {
  status?: SubscriptionStatus | null;
  plan?: SubscriptionPlan | null;
  is_trial?: boolean | null;
  trial_ends_at?: string | null;
  ends_at?: string | null;
  days_remaining?: number | null;
};

const STATUS_LABELS: Record<SubscriptionStatus, string> = {
  active: 'Đang hoạt động',
  trialing: 'Đang dùng thử',
  expired: 'Đã hết hạn',
  past_due: 'Quá hạn thanh toán',
  cancelled: 'Đã hủy',
  suspended: 'Tạm ngưng',
  none: 'Chưa đăng ký',
};

const STATUS_CLASSES: Record<SubscriptionStatus, string> = {
  active: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
  trialing: 'bg-sky-50 text-sky-700 ring-sky-600/20',
  expired: 'bg-rose-50 text-rose-700 ring-rose-600/20',
  past_due: 'bg-amber-50 text-amber-700 ring-amber-600/20',
  cancelled: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  suspended: 'bg-orange-50 text-orange-700 ring-orange-600/20',
  none: 'bg-slate-100 text-slate-600 ring-slate-500/20',
};

const INTERVAL_LABELS: Record<string, string> = {
  day: 'ngày',
  week: 'tuần',
  month: 'tháng',
  year: 'năm',
};

const RETRY_BUTTON_CLASS =
  'mt-4 inline-flex items-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-emerald-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2';

const MISSING_VALUE = 'Chưa có thông tin';

function PlanSubscriptionLink({ children }: { children: string }) {
  return (
    <Link
      href='/subscription'
      className='inline-flex min-h-[44px] w-full items-center justify-center rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 sm:w-auto'
    >
      {children}
    </Link>
  );
}

function isSubscriptionStatus(value: unknown): value is SubscriptionStatus {
  return typeof value === 'string' && Object.hasOwn(STATUS_LABELS, value);
}

function formatDate(value?: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'long',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(date);
}

function formatPrice(plan: SubscriptionPlan): string | null {
  if (plan.price === null || plan.price === undefined || plan.price === '') return null;
  const amount = typeof plan.price === 'number' ? plan.price : Number(plan.price);
  if (!Number.isFinite(amount)) return null;
  const formatted = new Intl.NumberFormat('vi-VN', {
    style: 'currency',
    currency: 'VND',
    maximumFractionDigits: 0,
  }).format(amount);
  const interval =
    typeof plan.interval === 'string' && Object.hasOwn(INTERVAL_LABELS, plan.interval)
      ? INTERVAL_LABELS[plan.interval]
      : null;
  return interval ? `${formatted} / ${interval}` : formatted;
}

function formatRemaining(status: SubscriptionStatus, days?: number | null): string | null {
  if (status === 'expired') return 'Đã hết hạn';
  if (typeof days !== 'number' || !Number.isFinite(days)) return null;
  if (days <= 0) return 'Đến hạn hôm nay';
  return `Còn ${new Intl.NumberFormat('vi-VN').format(days)} ngày`;
}

function getDateLabel(status: SubscriptionStatus): string {
  if (status === 'active') return 'Ngày gia hạn tiếp theo';
  if (status === 'trialing') return 'Ngày kết thúc dùng thử';
  if (status === 'expired') return 'Ngày hết hạn';
  return 'Ngày kết thúc';
}

function getRelevantDate(subscription: Subscription, status: SubscriptionStatus): string | null {
  if (status === 'trialing') {
    return formatDate(subscription.trial_ends_at) ?? formatDate(subscription.ends_at);
  }
  return formatDate(subscription.ends_at) ?? formatDate(subscription.trial_ends_at);
}

function SubscriptionPanel() {
  const [reloadToken, setReloadToken] = useState(0);
  const [state, setState] = useState<{
    loading: boolean;
    error: boolean;
    data: Subscription | null;
  }>({ loading: true, error: false, data: null });

  useEffect(() => {
    const controller = new AbortController();
    let mounted = true;
    const timeoutId = window.setTimeout(() => controller.abort(), 15000);

    async function load() {
      try {
        const response = await api.get('/subscription', { signal: controller.signal });
        const data = unwrapData<Subscription>(response.data);
        if (!mounted) return;
        setState({ loading: false, error: false, data: data ?? null });
      } catch {
        if (!mounted) return;
        setState({ loading: false, error: true, data: null });
      } finally {
        window.clearTimeout(timeoutId);
      }
    }

    void load();

    return () => {
      mounted = false;
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [reloadToken]);

  const retry = useCallback(() => {
    setState({ loading: true, error: false, data: null });
    setReloadToken((value) => value + 1);
  }, []);

  if (state.loading) {
    return (
      <div className='admin-card p-6' role='status' aria-live='polite'>
        <p className='text-sm text-slate-600'>Đang tải thông tin gói cước…</p>
      </div>
    );
  }

  if (state.error) {
    return (
      <div className='admin-card p-6'>
        <p className='text-sm text-rose-700'>Không thể tải thông tin gói cước.</p>
        <button type='button' onClick={retry} className={RETRY_BUTTON_CLASS}>
          Thử lại
        </button>
      </div>
    );
  }

  const data = state.data;

  if (!data || !isSubscriptionStatus(data.status)) {
    return (
      <div className='admin-card p-6'>
        <p className='text-sm text-rose-700'>Không thể xác định thông tin gói cước.</p>
        <button type='button' onClick={retry} className={RETRY_BUTTON_CLASS}>
          Thử lại
        </button>
      </div>
    );
  }

  if (data.status === 'none') {
    return (
      <section aria-labelledby='plan-subscription-heading' className='admin-card p-6'>
        <div className='flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between'>
          <div className='space-y-1'>
            <h2 id='plan-subscription-heading' className='text-base font-semibold text-slate-900'>
              Chưa đăng ký gói cước
            </h2>
            <p className='text-sm text-slate-600'>Xem các lựa chọn gói cước và tiếp tục đăng ký.</p>
          </div>
          <PlanSubscriptionLink>Đăng ký gói cước</PlanSubscriptionLink>
        </div>
      </section>
    );
  }

  const status = data.status;
  const plan = data.plan ?? null;
  const isTrial = status === 'trialing' || (data.is_trial === true && status !== 'expired');
  const planName = plan?.name?.trim() || MISSING_VALUE;
  const dateLabel = getDateLabel(status);
  const dateValue = getRelevantDate(data, status) ?? MISSING_VALUE;
  const remaining = formatRemaining(status, data.days_remaining) ?? MISSING_VALUE;
  const fee = isTrial
    ? 'Miễn phí trong kỳ dùng thử'
    : plan
      ? formatPrice(plan) ?? MISSING_VALUE
      : MISSING_VALUE;

  return (
    <div className='admin-card p-6'>
      <div className='flex flex-wrap items-start justify-between gap-3'>
        <h2 className='text-lg font-semibold text-slate-900'>{planName}</h2>
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${STATUS_CLASSES[status]}`}
        >
          {STATUS_LABELS[status]}
        </span>
      </div>
      <dl className='mt-6 grid grid-cols-1 gap-6 sm:grid-cols-3'>
        <div>
          <dt className='text-xs font-medium uppercase tracking-wide text-slate-500'>{dateLabel}</dt>
          <dd className='mt-1 text-sm text-slate-900'>{dateValue}</dd>
        </div>
        <div>
          <dt className='text-xs font-medium uppercase tracking-wide text-slate-500'>Thời hạn</dt>
          <dd className='mt-1 text-sm text-slate-900'>{remaining}</dd>
        </div>
        <div>
          <dt className='text-xs font-medium uppercase tracking-wide text-slate-500'>Phí</dt>
          <dd className='mt-1 text-sm text-slate-900'>{fee}</dd>
        </div>
      </dl>
      {status === 'expired' || status === 'past_due' || status === 'cancelled' || status === 'suspended' ? (
        <div className='mt-5 flex flex-col border-t border-slate-200 pt-4 sm:flex-row sm:justify-end'>
          <PlanSubscriptionLink>Gia hạn gói cước</PlanSubscriptionLink>
        </div>
      ) : null}
    </div>
  );
}

export default function SubscriptionPage() {
  const { loading, role } = useAdminAccess();
  const token = useAccessToken();
  const isOwner = typeof role === 'string' && role.toLowerCase() === 'owner';

  return (
    <section className='space-y-6'>
      <header>
        <h1 className='text-2xl font-semibold text-slate-900'>Gói cước</h1>
        <p className='mt-1 text-sm text-slate-600'>Gói cước của tài khoản đang đăng nhập</p>
      </header>
      {loading ? (
        <div className='admin-card p-6' role='status' aria-live='polite'>
          <p className='text-sm text-slate-600'>Đang kiểm tra quyền truy cập…</p>
        </div>
      ) : !isOwner ? (
        <div className='admin-card p-6'>
          <p className='text-sm text-slate-700'>Chỉ chủ cửa hàng có thể xem gói cước.</p>
        </div>
      ) : !token ? (
        <div className='admin-card p-6'>
          <p className='text-sm text-rose-700'>
            Không thể xác thực phiên đăng nhập. Vui lòng đăng nhập lại.
          </p>
        </div>
      ) : (
        <SubscriptionPanel key={token} />
      )}
    </section>
  );
}
