"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";
import {
  AuthShell,
  AuthCard,
  AuthHeading,
  AuthField,
  PrimaryButton,
} from "@/components/auth/auth-ui";
import { getApiBaseUrl } from "@/lib/api";

function ResetForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [form, setForm] = useState({
    token: params.get("token") ?? "",
    email: params.get("email") ?? "",
    password: "",
    password_confirmation: "",
  });
  const [loading, setLoading] = useState(false);

  const updateField = (field: keyof typeof form, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();

    if (form.password !== form.password_confirmation) {
      toast.error("Mật khẩu xác nhận không khớp");
      return;
    }

    setLoading(true);

    try {
      await axios.post(`${getApiBaseUrl()}/auth/password/reset`, form);
      toast.success("Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại.");
      setTimeout(() => router.push("/auth/login"), 1200);
    } catch (error: unknown) {
      const data = (
        error as {
          response?: { data?: { message?: string; errors?: Record<string, string[]> } };
        }
      ).response?.data;
      toast.error(
        data?.errors
          ? Object.values(data.errors).flat()[0]
          : data?.message || "Liên kết không hợp lệ hoặc đã hết hạn.",
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <AuthHeading
        title="Đặt lại mật khẩu"
        subtitle="Tạo mật khẩu mới cho tài khoản quản trị."
      />

      <form className="mt-7 space-y-4" onSubmit={handleSubmit}>
        <AuthField
          id="email"
          label="Email"
          type="email"
          name="email"
          autoComplete="email"
          required
          value={form.email}
          onChange={(event) => updateField("email", event.target.value)}
        />
        <AuthField
          id="password"
          label="Mật khẩu mới"
          type="password"
          name="password"
          autoComplete="new-password"
          required
          value={form.password}
          onChange={(event) => updateField("password", event.target.value)}
          hint="Tối thiểu 8 ký tự."
        />
        <AuthField
          id="password_confirmation"
          label="Xác nhận mật khẩu"
          type="password"
          name="password_confirmation"
          autoComplete="new-password"
          required
          value={form.password_confirmation}
          onChange={(event) => updateField("password_confirmation", event.target.value)}
        />
        <input type="hidden" value={form.token} readOnly />

        <div className="pt-1">
          <PrimaryButton type="submit" disabled={loading} loading={loading}>
            Đặt lại mật khẩu
          </PrimaryButton>
        </div>
      </form>

      <p className="mt-7 text-center text-sm leading-[1.5] text-ml-slate">
        <Link
          href="/auth/login"
          className="font-medium text-ml-ink underline decoration-ml-hairline underline-offset-4 transition-colors duration-150 hover:decoration-ml-ink"
        >
          Quay lại đăng nhập
        </Link>
      </p>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell>
      <AuthCard>
        <Suspense fallback={<p className="text-sm text-ml-slate">Đang tải...</p>}>
          <ResetForm />
        </Suspense>
      </AuthCard>
    </AuthShell>
  );
}
