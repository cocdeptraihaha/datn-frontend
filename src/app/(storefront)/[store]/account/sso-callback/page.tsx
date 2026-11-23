"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import customerApi, { setCustomerToken } from "@/lib/customerApi";

function ExchangeContent() {
  const router = useRouter();
  const params = useSearchParams();
  const code = params.get("code") ?? "";
  const state = params.get("state") ?? "";
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;

    const expectedState = sessionStorage.getItem("customer_sso_state");
    sessionStorage.removeItem("customer_sso_state");

    if (!code || !state || state !== expectedState) {
      Promise.resolve().then(() => {
        if (!cancelled) setError("Phiên SSO không hợp lệ. Vui lòng đăng nhập lại.");
      });
      return () => {
        cancelled = true;
      };
    }

    customerApi
      .post("/customer/sso/exchange", { code })
      .then((res) => {
        if (cancelled) return;
        setCustomerToken(res.data.token);
        router.replace("/account");
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(
          (err as { response?: { data?: { message?: string } } }).response?.data
            ?.message || "Mã đăng nhập không hợp lệ hoặc đã hết hạn.",
        );
      });

    return () => {
      cancelled = true;
    };
  }, [code, router, state]);

  return (
    <div className="container mx-auto py-16 px-4 max-w-md min-h-[70vh]">
      <div className="bg-white rounded-lg border border-gray-200 p-8 text-center shadow-sm">
        {error ? (
          <>
            <p className="text-sm text-red-600">{error}</p>
            <p className="mt-4 text-sm text-gray-600">
              <Link href="/account/login" className="text-tenant-primary font-medium">
                Đăng nhập lại
              </Link>
            </p>
          </>
        ) : (
          <p className="text-sm text-gray-500">Đang hoàn tất đăng nhập...</p>
        )}
      </div>
    </div>
  );
}

export default function CustomerSsoCallbackPage() {
  return (
    <Suspense
      fallback={
        <div className="container mx-auto py-16 px-4 max-w-md text-sm text-gray-500">
          Đang tải...
        </div>
      }
    >
      <ExchangeContent />
    </Suspense>
  );
}
