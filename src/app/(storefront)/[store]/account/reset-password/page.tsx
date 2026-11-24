"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent, Suspense, useState } from "react";
import { ArrowLeft, KeyRound, Loader2, Mail } from "lucide-react";
import customerApi from "@/lib/customerApi";
import StorefrontAuthShell from "@/components/storefront/StorefrontAuthShell";
import {
  AuthField,
  AuthNotice,
  PasswordField,
  authLinkClass,
  authPrimaryButtonClass,
} from "@/components/storefront/AuthFields";

const cardClass =
  "rounded-[2rem] border border-slate-200/70 bg-white p-6 shadow-xl shadow-slate-900/[0.06] sm:p-8";

function ResetForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [form, setForm] = useState({
    token: params.get("token") ?? "",
    email: params.get("email") ?? "",
    password: "",
    password_confirmation: "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const updateField = (field: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (error) setError("");
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();

    if (form.password !== form.password_confirmation) {
      setError("Mật khẩu xác nhận không khớp");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      await customerApi.post("/customer/password/reset", form);
      router.replace("/account/login");
    } catch (err: unknown) {
      const data = (
        err as {
          response?: { data?: { message?: string; errors?: Record<string, string[]> } };
        }
      ).response?.data;
      setError(
        data?.errors
          ? Object.values(data.errors).flat()[0]
          : data?.message || "Liên kết không hợp lệ hoặc đã hết hạn.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className={cardClass}>
      <div className="mb-6">
        <span className="sf-tint mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl text-tenant-primary ring-1 ring-tenant-primary/10">
          <KeyRound className="h-5 w-5" />
        </span>
        <h1 className="text-2xl font-black tracking-tight text-slate-900">Đặt lại mật khẩu</h1>
        <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
          Tạo mật khẩu mới cho tài khoản của bạn.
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
          value={form.email}
          onChange={(event) => updateField("email", event.target.value)}
        />

        <PasswordField
          label="Mật khẩu mới"
          name="password"
          autoComplete="new-password"
          placeholder="Tạo mật khẩu mới"
          required
          minLength={8}
          hint="Tối thiểu 8 ký tự."
          value={form.password}
          onChange={(event) => updateField("password", event.target.value)}
        />

        <PasswordField
          label="Nhập lại mật khẩu mới"
          name="password_confirmation"
          autoComplete="new-password"
          placeholder="Nhập lại mật khẩu mới"
          required
          minLength={8}
          value={form.password_confirmation}
          onChange={(event) => updateField("password_confirmation", event.target.value)}
        />

        {error ? <AuthNotice tone="error">{error}</AuthNotice> : null}

        <div className="pt-1">
          <button type="submit" disabled={submitting} className={authPrimaryButtonClass}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Đang lưu...
              </>
            ) : (
              "Đặt lại mật khẩu"
            )}
          </button>
        </div>
      </form>

      <p className="mt-6 border-t border-slate-100 pt-5 text-center text-sm">
        <Link
          href="/account/login"
          className={`inline-flex items-center gap-1.5 ${authLinkClass}`}
        >
          <ArrowLeft className="h-4 w-4" />
          Quay lại đăng nhập
        </Link>
      </p>
    </div>
  );
}

export default function CustomerResetPasswordPage() {
  return (
    <StorefrontAuthShell>
      <Suspense
        fallback={
          <div className={cardClass}>
            <div className="mb-6 flex items-center gap-3">
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <Loader2 className="h-5 w-5 animate-spin" />
              </span>
              <div className="space-y-2">
                <div className="h-4 w-36 animate-pulse rounded-full bg-slate-100" />
                <div className="h-3 w-48 animate-pulse rounded-full bg-slate-100" />
              </div>
            </div>
            <p className="sr-only">Đang tải biểu mẫu đặt lại mật khẩu...</p>
          </div>
        }
      >
        <ResetForm />
      </Suspense>
    </StorefrontAuthShell>
  );
}
