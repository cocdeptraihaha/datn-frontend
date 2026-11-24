"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { ArrowRight, Loader2, Mail, Phone, User, UserPlus } from "lucide-react";
import StorefrontAuthShell from "@/components/storefront/StorefrontAuthShell";
import {
  AuthField,
  AuthNotice,
  PasswordField,
  authLinkClass,
  authPrimaryButtonClass,
} from "@/components/storefront/AuthFields";
import { useCustomerAuth } from "@/components/storefront/CustomerAuthProvider";

export default function CustomerRegisterPage() {
  const router = useRouter();
  const { account, loading, register } = useCustomerAuth();
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    password: "",
    password_confirmation: "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && account) {
      router.replace("/account");
    }
  }, [account, loading, router]);

  const updateField = (field: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (error) setError("");
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setError("");

    try {
      await register({
        name: form.name,
        email: form.email,
        phone: form.phone || undefined,
        password: form.password,
        password_confirmation: form.password_confirmation,
      });
      router.replace("/account");
    } catch (err: unknown) {
      const data = (err as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } })
        .response?.data;
      setError(
        data?.errors
          ? Object.values(data.errors).flat()[0]
          : data?.message || "Không thể tạo tài khoản",
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <StorefrontAuthShell>
      <div className="rounded-[2rem] border border-slate-200/70 bg-white p-6 shadow-xl shadow-slate-900/[0.06] sm:p-8">
        <div className="mb-6">
          <span className="sf-tint mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl text-tenant-primary ring-1 ring-tenant-primary/10">
            <UserPlus className="h-5 w-5" />
          </span>
          <h1 className="text-2xl font-black tracking-tight text-slate-900">Tạo tài khoản</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
            Dùng cùng tài khoản để mua sắm ở nhiều cửa hàng.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" aria-busy={submitting}>
          <AuthField
            label="Họ tên"
            name="name"
            autoComplete="name"
            placeholder="Nguyễn Văn A"
            required
            icon={<User />}
            value={form.name}
            onChange={(event) => updateField("name", event.target.value)}
          />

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

          <AuthField
            label="Số điện thoại"
            type="tel"
            name="phone"
            autoComplete="tel"
            inputMode="tel"
            placeholder="0900 000 000"
            icon={<Phone />}
            value={form.phone}
            onChange={(event) => updateField("phone", event.target.value)}
          />

          <PasswordField
            label="Mật khẩu"
            name="password"
            autoComplete="new-password"
            placeholder="Tạo mật khẩu"
            required
            minLength={8}
            hint="Tối thiểu 8 ký tự."
            value={form.password}
            onChange={(event) => updateField("password", event.target.value)}
          />

          <PasswordField
            label="Nhập lại mật khẩu"
            name="password_confirmation"
            autoComplete="new-password"
            placeholder="Nhập lại mật khẩu"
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
                  Đang tạo tài khoản...
                </>
              ) : (
                <>
                  Đăng ký
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </div>
        </form>

        <p className="mt-6 border-t border-slate-100 pt-5 text-center text-sm text-slate-500">
          Đã có tài khoản?{" "}
          <Link href="/account/login" className={authLinkClass}>
            Đăng nhập
          </Link>
        </p>
      </div>
    </StorefrontAuthShell>
  );
}
