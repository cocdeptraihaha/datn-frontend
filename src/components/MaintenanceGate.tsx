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
    <main className="flex min-h-dvh w-full items-center justify-center bg-admin-canvas px-4 py-10 text-card-foreground sm:px-6">
      <div className="w-full max-w-lg rounded-3xl border border-border bg-card p-6 shadow-card sm:p-10">
        <div
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className="flex flex-col items-center text-center"
        >
          <div className="flex items-center gap-2.5">
            <span
              aria-hidden="true"
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground"
            >
              <Store className="h-5 w-5" />
            </span>
            <span className="text-lg font-semibold tracking-tight">
              Tenantify
            </span>
          </div>

          <div
            aria-hidden="true"
            className="mt-7 flex h-16 w-16 items-center justify-center rounded-2xl bg-accent text-accent-foreground"
          >
            <Wrench className="h-7 w-7" />
          </div>

          <p className="mt-4 rounded-full bg-accent px-3 py-1 text-sm font-semibold text-accent-foreground">
            Phạm vi: {copy.label}
          </p>

          <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
            Hệ thống đang bảo trì
          </h1>

          <p
            className="mt-3 whitespace-pre-wrap break-words text-base leading-7 text-muted-foreground [overflow-wrap:anywhere]"
            style={{ overflowWrap: "anywhere" }}
          >
            {message}
          </p>

          <div className="mt-6 w-full rounded-2xl border border-border bg-muted px-4 py-3 text-sm leading-6 text-muted-foreground">
            {copy.service} tạm thời gián đoạn. Trang sẽ tự động tải lại khi dịch vụ hoạt động trở lại.
          </div>
        </div>

        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-[var(--app-primary-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card sm:w-auto"
          >
            Thử lại
          </button>
        </div>
      </div>
    </main>
  );
}
