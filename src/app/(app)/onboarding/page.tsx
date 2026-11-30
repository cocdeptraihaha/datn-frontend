'use client';

import Link from 'next/link';
import { useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import FirstStoreWelcome from '@/components/admin/FirstStoreWelcome';
import { unwrapData } from '@/lib/apiEnvelope';
import { useAuthMeQuery } from '@/lib/queries';

type MeTenant = { id?: string };
type MePayload = { is_super_admin?: boolean; tenants?: MeTenant[] };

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

  const me = useMemo<MePayload | null>(() => {
    if (status !== 'success' || envelope == null) return null;
    const data = unwrapData<MePayload>(envelope);
    if (data == null || typeof data !== 'object') return null;
    return data;
  }, [envelope, status]);

  const isSuperAdmin = me?.is_super_admin === true;
  const tenants = me !== null && Array.isArray(me.tenants) ? me.tenants : null;
  const tenantCount = tenants === null ? 0 : tenants.length;

  useEffect(() => {
    if (status !== 'success' || me === null) return;
    if (isSuperAdmin) {
      router.replace('/auth/login');
      return;
    }
    if (tenants === null) return;
    if (tenantCount === 1) {
      router.replace('/admin');
    } else if (tenantCount > 1) {
      router.replace('/admin/select-store');
    }
  }, [status, me, isSuperAdmin, tenants, tenantCount, router]);

  if (status === 'pending') {
    return <StatusScreen message='Đang kiểm tra tài khoản…' />;
  }

  const hasInvalidPayload = status === 'success' && me === null;
  const hasMissingTenants = status === 'success' && !isSuperAdmin && tenants === null;

  if (isError || hasInvalidPayload || hasMissingTenants) {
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

  if (status !== 'success') {
    return <StatusScreen message='Đang kiểm tra tài khoản…' />;
  }

  if (isSuperAdmin || tenantCount > 0) {
    return <StatusScreen message='Đang chuyển hướng…' />;
  }

  return <FirstStoreWelcome />;
}
