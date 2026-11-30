'use client';

import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeftRight, ArrowRight, Loader2, Mail, Store } from 'lucide-react';
import api from '@/lib/api';
import { unwrapData } from '@/lib/apiEnvelope';
import { queryKeys } from '@/lib/queries';

type SubscriptionState = { can_create_store?: boolean };

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2';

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
  const destination = canCreateStore ? '/auth/create-store' : '/subscription';

  return (
    <div className='min-h-dvh bg-ml-canvas text-ml-ink'>
      <header className='border-b border-ml-hairline'>
        <div className='mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6'>
          <div className='flex items-center gap-2 text-ml-ink'>
            <span className='grid h-8 w-8 place-items-center rounded-lg bg-emerald-600 text-white'>
              <Store className='h-4 w-4' aria-hidden='true' />
            </span>
            <span className='text-sm font-semibold tracking-tight'>Tenantify</span>
          </div>
          <Link
            href='/auth/login?switch=1'
            className={
              'inline-flex items-center gap-2 rounded-md px-3 py-2 text-sm font-medium text-ml-slate transition-colors hover:text-ml-ink ' +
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
            className='text-3xl font-semibold tracking-tight text-ml-ink sm:text-4xl'
          >
            Chào mừng đến với Tenantify
          </h1>
          <p className='max-w-2xl text-base leading-relaxed text-ml-slate'>
            Tài khoản của bạn chưa có cửa hàng nào. Hãy tạo cửa hàng đầu tiên để bắt đầu thiết lập
            gian hàng, sản phẩm và storefront.
          </p>
          <div className='pt-2'>
            {isChecking ? (
              <span
                aria-busy='true'
                aria-disabled='true'
                className='inline-flex cursor-wait items-center gap-2 rounded-lg bg-emerald-600/60 px-5 py-3 text-sm font-semibold text-white'
              >
                <Loader2 className='h-4 w-4 animate-spin' aria-hidden='true' />
                Đang kiểm tra tài khoản…
              </span>
            ) : (
              <Link
                href={destination}
                className={
                  'inline-flex items-center gap-2 rounded-lg bg-emerald-700 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 ' +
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
          className='rounded-xl border border-ml-hairline bg-ml-surface p-5 sm:p-6'
        >
          <h2
            id='invite-heading'
            className='flex items-center gap-2 text-base font-semibold text-ml-ink'
          >
            <Mail className='h-4 w-4 text-emerald-600' aria-hidden='true' />
            Đã nhận lời mời?
          </h2>
          <p className='mt-2 text-sm leading-relaxed text-ml-slate'>
            Mở liên kết trong email mời của chủ cửa hàng và làm theo hướng dẫn. Hãy dùng đúng địa
            chỉ email được mời.
          </p>
        </section>
      </main>
    </div>
  );
}
