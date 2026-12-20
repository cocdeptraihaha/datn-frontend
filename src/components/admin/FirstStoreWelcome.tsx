'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeftRight, ArrowRight, Loader2, Mail, Store } from 'lucide-react';
import api from '@/lib/api';
import { unwrapData } from '@/lib/apiEnvelope';
import { queryKeys } from "@/lib/query-keys";

type SubscriptionState = {
  can_create_store?: boolean;
  trial_available?: boolean;
  status?: string;
};

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2';

export default function FirstStoreWelcome() {
  const subscriptionQuery = useQuery({
    queryKey: queryKeys.subscriptionState,
    queryFn: async () =>
      unwrapData<SubscriptionState | undefined>((await api.get('/subscription')).data) ?? {},
    retry: false,
    staleTime: 30_000,
  });

  const isChecking = subscriptionQuery.isPending;
  const canCreateStore = subscriptionQuery.data?.can_create_store === true;
  const canStartTrial =
    subscriptionQuery.data?.trial_available === true &&
    subscriptionQuery.data?.status !== 'expired';
  const destination =
    canCreateStore || canStartTrial ? '/auth/create-store' : '/subscription';

  return (
    <div className='min-h-dvh bg-[var(--app-canvas)] text-[var(--app-card-foreground)]'>
      <header className='border-b border-[var(--app-border)]'>
        <div className='mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6'>
          <div className='flex items-center gap-2 text-[var(--app-card-foreground)]'>
            <span className='grid h-8 w-8 place-items-center rounded-lg bg-[var(--app-primary)] text-[var(--app-primary-foreground)]'>
              <Store className='h-4 w-4' aria-hidden='true' />
            </span>
            <span className='text-sm font-semibold tracking-tight'>Tenantify</span>
          </div>
          <Link
            href='/auth/login?switch=1'
            className={
              'inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-[var(--app-muted-foreground)] transition-colors hover:text-[var(--app-card-foreground)] ' +
              focusRing
            }
          >
            <ArrowLeftRight className='h-4 w-4' aria-hidden='true' />
            Đổi tài khoản
          </Link>
        </div>
      </header>

      <main className='mx-auto flex w-full max-w-3xl flex-col gap-10 px-4 py-12 sm:px-6 sm:py-16'>
        <section aria-labelledby='welcome-heading' className='flex flex-col items-start gap-4'>
          <h1
            id='welcome-heading'
            className='text-3xl font-semibold tracking-tight text-[var(--app-card-foreground)] sm:text-4xl'
          >
            Chào mừng đến với Tenantify
          </h1>
          <p className='max-w-2xl text-base leading-relaxed text-[var(--app-muted-foreground)]'>
            Tài khoản của bạn chưa có cửa hàng nào. Hãy tạo cửa hàng đầu tiên để bắt đầu thiết lập
            gian hàng, sản phẩm và storefront.
          </p>
          <div className='pt-2'>
            {isChecking ? (
              <span
                aria-busy='true'
                aria-disabled='true'
                className='inline-flex cursor-wait items-center gap-2 rounded-lg bg-[var(--app-primary)] px-5 py-3 text-sm font-semibold text-[var(--app-primary-foreground)] opacity-60'
              >
                <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
                Đang kiểm tra tài khoản…
              </span>
            ) : (
              <Link
                href={destination}
                className={
                  'inline-flex items-center gap-2 rounded-lg bg-[var(--app-primary)] px-5 py-3 text-sm font-semibold text-[var(--app-primary-foreground)] transition-colors hover:bg-[var(--app-primary-hover)] ' +
                  focusRing
                }
              >
                Tạo cửa hàng đầu tiên
                <ArrowRight className='h-4 w-4' aria-hidden='true' />
              </Link>
            )}
          </div>
        </section>

        <section
          aria-labelledby='invite-heading'
          className='rounded-xl border border-[var(--app-border)] bg-[var(--app-card)] p-5 sm:p-6'
        >
          <h2
            id='invite-heading'
            className='flex items-center gap-2 text-base font-semibold text-[var(--app-card-foreground)]'
          >
            <Mail className='h-4 w-4 text-[var(--app-primary)]' aria-hidden='true' />
            Đã nhận lời mời?
          </h2>
          <p className='mt-2 text-sm leading-relaxed text-[var(--app-muted-foreground)]'>
            Mở liên kết trong email mời của chủ cửa hàng và làm theo hướng dẫn. Hãy dùng đúng địa
            chỉ email được mời.
          </p>
        </section>
      </main>
    </div>
  );
}
