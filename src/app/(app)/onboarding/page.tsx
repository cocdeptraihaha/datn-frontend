'use client';

import Link from 'next/link';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import FirstStoreWelcome from '@/components/admin/FirstStoreWelcome';
import { useAuthMeQuery } from "@/features/auth/queries";
import { resolveOnboarding } from '@/features/auth/onboarding/resolveOnboarding';

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2';

const statusClass = 'text-sm text-ml-slate';

function StatusScreen({ message }: { message: string }) {
  return (
    <main className='grid min-h-dvh place-items-center bg-ml-canvas px-4 text-ml-ink'>
      <p role='status' aria-live='polite' className={statusClass}>
        {message}
      </p>
    </main>
  );
}

export default function OnboardingPage() {
  const router = useRouter();
  const { data: envelope, isError, status } = useAuthMeQuery();

  const { redirectTarget, view } = resolveOnboarding({ envelope, status, isError });

  useEffect(() => {
    if (redirectTarget) {
      router.replace(redirectTarget);
    }
  }, [redirectTarget, router]);

  if (view === 'checking') {
    return <StatusScreen message='Đang kiểm tra tài khoản…' />;
  }

  if (view === 'unverifiable') {
    return (
      <main className='grid min-h-dvh place-items-center bg-ml-canvas px-4 text-ml-ink'>
        <div className='w-full max-w-md rounded-xl border border-ml-hairline bg-white p-6 text-center'>
          <h1 className='text-lg font-semibold'>Không thể xác minh tài khoản</h1>
          <p className='mt-2 text-sm leading-relaxed text-ml-slate'>
            Phiên đăng nhập có thể đã hết hạn hoặc dữ liệu tài khoản không hợp lệ. Hãy đổi sang
            tài khoản khác rồi đăng nhập lại.
          </p>
          <div className='mt-4 flex justify-center'>
            <Link
              href='/auth/login?switch=1'
              className={
                'inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 ' +
                focusRing
              }
            >
              Đổi tài khoản
            </Link>
          </div>
        </div>
      </main>
    );
  }

  if (view === 'redirecting') {
    return <StatusScreen message='Đang chuyển hướng…' />;
  }

  return <FirstStoreWelcome />;
}
