"use client";

import type { ReactNode } from "react";
import { Store, Wrench } from "lucide-react";

import { useMaintenance } from "@/lib/useMaintenance";

type MaintenanceScope = "storefront" | "merchant_admin";

interface MaintenanceGateProps {
  children: ReactNode;
  scope: MaintenanceScope;
}

const SCOPE_COPY: Record<
  MaintenanceScope,
  {
    label: string;
    service: string;
  }
> = {
  storefront: {
    label: "Cửa hàng trực tuyến",
    service: "Mua sắm và đặt hàng",
  },
  merchant_admin: {
    label: "Khu vực quản trị người bán",
    service: "Quản trị cửa hàng",
  },
};

export default function MaintenanceGate({
  children,
  scope,
}: MaintenanceGateProps) {
  const message = useMaintenance(scope);

  if (message === null) {
    return <>{children}</>;
  }

  const copy = SCOPE_COPY[scope];

  function handleRetry() {
    window.location.reload();
  }

  return (
    <main className="flex min-h-screen w-full items-center justify-center bg-emerald-50 px-4 py-10 text-slate-900 sm:px-6">
      <div className="w-full max-w-lg rounded-3xl border border-emerald-100 bg-white p-6 shadow-xl shadow-emerald-900/5 sm:p-10">
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="flex flex-col items-center text-center"
        >
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm shadow-emerald-600/20"
            >
              <Store className="h-5 w-5" />
            </span>
            <span className="text-lg font-semibold tracking-tight text-slate-900">
              Tenantify
            </span>
          </div>

          <div
            aria-hidden="true"
            className="mt-7 flex h-16 w-16 items-center justify-center rounded-2xl border border-emerald-100 bg-emerald-50 text-emerald-600"
          >
            <Wrench className="h-7 w-7" />
          </div>

          <p className="mt-4 rounded-full bg-emerald-50 px-3 py-1 text-xs font-medium tracking-wide text-emerald-700">
            Phạm vi: {copy.label}
          </p>

          <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Hệ thống đang bảo trì
          </h1>

          <p
            className="mt-3 whitespace-pre-wrap break-words text-base leading-7 text-slate-700 [overflow-wrap:anywhere]"
            style={{ overflowWrap: "anywhere" }}
          >
            {message}
          </p>

          <div className="mt-6 w-full rounded-2xl border border-emerald-100 bg-emerald-50/60 px-4 py-3 text-sm leading-6 text-slate-600">
            {copy.service} tạm thời gián đoạn. Trang sẽ tự động tải lại khi dịch vụ hoạt động trở lại.
          </div>
        </div>

        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex w-full items-center justify-center rounded-xl bg-emerald-700 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2 focus-visible:ring-offset-white sm:w-auto"
          >
            Thử lại
          </button>
        </div>
      </div>
    </main>
  );
}
