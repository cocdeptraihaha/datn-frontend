"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { useCustomerAuth } from "@/components/storefront/CustomerAuthProvider";
import { getRootDomain } from "@/lib/api";

export default function CustomerLoginPage() {
  const router = useRouter();
  const { account, loading, login } = useCustomerAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && account) {
      router.replace("/account");
    }
  }, [account, loading, router]);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      await login(email, password);
      router.replace("/account");
    } catch (err: unknown) {
      const message =
        (err as { response?: { data?: { message?: string } } }).response?.data
          ?.message || "Không thể đăng nhập";
      setError(message);
    } finally {
      setSubmitting(false);
    }
  };

  const goToSso = () => {
    const port = window.location.port ? `:${window.location.port}` : "";
    const rootHost = getRootDomain();
    const domain = encodeURIComponent(window.location.hostname);
    const state = crypto.randomUUID();
    sessionStorage.setItem("customer_sso_state", state);
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- navigating to another origin (root SSO host)
    window.location.href = `${window.location.protocol}//${rootHost}${port}/customer/sso?domain=${domain}&state=${state}`;
  };

  return (
    <div className="container mx-auto py-16 px-4 max-w-md min-h-[70vh]">
      <div className="bg-white rounded-lg border border-gray-200 p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-gray-900">Đăng nhập khách hàng</h1>
        <p className="text-sm text-gray-500 mt-1">
          Một tài khoản dùng được cho mọi cửa hàng trong hệ thống.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-tenant-primary"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Mật khẩu
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-tenant-primary"
            />
            <div className="mt-1 text-right">
              <Link
                href="/account/forgot-password"
                className="text-xs font-medium text-tenant-primary hover:underline"
              >
                Quên mật khẩu?
              </Link>
            </div>
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-md bg-tenant-primary px-4 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:opacity-50"
          >
            {submitting ? "Đang đăng nhập..." : "Đăng nhập"}
          </button>
        </form>

        <div className="mt-6 border-t border-gray-100 pt-4">
          <button
            type="button"
            onClick={goToSso}
            className="w-full rounded-md border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
          >
            Đăng nhập bằng tài khoản chung (SSO)
          </button>
          <p className="mt-2 text-xs text-gray-500">
            Đã đăng nhập ở cửa hàng khác? Dùng SSO để vào nhanh.
          </p>
        </div>

        <p className="mt-6 text-sm text-gray-600">
          Chưa có tài khoản?{" "}
          <Link href="/account/register" className="text-tenant-primary font-medium">
            Đăng ký
          </Link>
        </p>
      </div>
    </div>
  );
}
