"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { ArrowRight, Loader2, LogIn, Mail, ShieldCheck } from "lucide-react";
import StorefrontAuthShell from "@/components/storefront/StorefrontAuthShell";
import {
  AuthField,
  AuthNotice,
  PasswordField,
  authLinkClass,
  authPrimaryButtonClass,
  authSecondaryButtonClass,
} from "@/components/storefront/AuthFields";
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
    <StorefrontAuthShell>
      <div className="rounded-[2rem] border border-slate-200/70 bg-white p-6 shadow-xl shadow-slate-900/[0.06] sm:p-8">
        <div className="mb-6">
          <span className="sf-tint mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl text-tenant-primary ring-1 ring-tenant-primary/10">
            <LogIn className="h-5 w-5" />
          </span>
          <h1 className="text-2xl font-black tracking-tight text-slate-900">Đăng nhập khách hàng</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
            Một tài khoản dùng được cho mọi cửa hàng trong hệ thống.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" aria-busy={submitting}>
          <AuthField
            label="Email"
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            placeholder="ban@vidu.com"
            required
            icon={<Mail />}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (error) setError("");
            }}
          />

          <PasswordField
            label="Mật khẩu"
            name="password"
            autoComplete="current-password"
            placeholder="Nhập mật khẩu của bạn"
            required
            value={password}
            onChange={(event) => {
              setPassword(event.target.value);
              if (error) setError("");
            }}
            labelAction={
              <Link
                href="/account/forgot-password"
                className={`${authLinkClass} text-xs`}
              >
                Quên mật khẩu?
              </Link>
            }
          />

          {error ? <AuthNotice tone="error">{error}</AuthNotice> : null}

          <div className="pt-1">
            <button type="submit" disabled={submitting} className={authPrimaryButtonClass}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Đang đăng nhập...
                </>
              ) : (
                <>
                  Đăng nhập
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </form>

        <div className="my-6 flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500">
          <span className="h-px flex-1 bg-slate-200" />
          hoặc
          <span className="h-px flex-1 bg-slate-200" />
        </div>

        <button type="button" onClick={goToSso} className={authSecondaryButtonClass}>
          <ShieldCheck className="h-[18px] w-[18px] text-tenant-primary" />
          Đăng nhập bằng tài khoản chung (SSO)
        </button>
        <p className="mt-2.5 text-xs leading-relaxed text-slate-500">
          Đã đăng nhập ở cửa hàng khác? Dùng SSO để vào nhanh.
        </p>

        <p className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-500">
          Chưa có tài khoản?{" "}
          <Link href="/account/register" className={authLinkClass}>
            Đăng ký ngay
          </Link>
        </p>
      </div>
    </StorefrontAuthShell>
  );
}
