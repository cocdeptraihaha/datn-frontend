"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import axios from "axios";
import { toast } from "sonner";
import {
  AuthShell,
  AuthCard,
  AuthHeading,
  AuthField,
  PrimaryButton,
} from "@/components/auth/auth-ui";
import { getApiBaseUrl, getRootDomain, TENANT_ID_KEY } from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";

function goToInvitedShop() {
  const port = window.location.port ? `:${window.location.port}` : "";
  window.location.replace(
    `${window.location.protocol}//${getRootDomain()}${port}/admin`,
  );
}

function AcceptInvitationForm() {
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

    if (!form.token) {
      toast.error("Liên kết mời không hợp lệ.");
      return;
    }

    setLoading(true);

    try {
      const response = await axios.post(
        `${getApiBaseUrl()}/auth/staff-invitations/accept`,
        form,
      );

      const data = unwrapData<{ tenant?: string }>(response.data);
      const token = (response.data.meta as { token?: string } | undefined)?.token;

      if (token && data?.tenant) {
        localStorage.setItem("access_token", token);
        localStorage.setItem(TENANT_ID_KEY, data.tenant);
      }

      toast.success("Bạn đã tham gia cửa hàng. Đang mở trang quản trị...");
      setTimeout(goToInvitedShop, 800);
    } catch (error: unknown) {
      console.error("staff invitation acceptance failed", error);
      const payload = (
        error as {
          response?: { data?: { message?: string; errors?: Record<string, string[]> } };
        }
      ).response?.data;
      const message = payload?.errors
        ? Object.values(payload.errors).flat()[0]
        : payload?.message || "Liên kết không hợp lệ hoặc đã hết hạn.";

      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <AuthHeading
        title="Chấp nhận lời mời"
        subtitle="Tham gia cửa hàng với vai trò nhân viên và bắt đầu quản lý công việc được giao."
      />

      <form className="mt-7 space-y-4" onSubmit={handleSubmit}>
        <AuthField
          id="email"
          label="Email được mời"
          type="email"
          name="email"
          autoComplete="email"
          required
          value={form.email}
          onChange={(event) => updateField("email", event.target.value)}
        />
        <AuthField
          id="password"
          label="Mật khẩu"
          type="password"
          name="password"
          autoComplete="current-password"
          required
          value={form.password}
          onChange={(event) => updateField("password", event.target.value)}
          hint="Tài khoản mới: đặt mật khẩu tối thiểu 8 ký tự. Tài khoản đã có: nhập mật khẩu hiện tại."
        />
        <AuthField
          id="password_confirmation"
          label="Xác nhận mật khẩu"
          type="password"
          name="password_confirmation"
          autoComplete="new-password"
          value={form.password_confirmation}
          onChange={(event) => updateField("password_confirmation", event.target.value)}
          hint="Chỉ cần khi tạo tài khoản mới."
        />
        <input type="hidden" value={form.token} readOnly />

        <div className="pt-1">
          <PrimaryButton type="submit" disabled={loading} loading={loading}>
            Chấp nhận lời mời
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

export default function AcceptInvitationPage() {
  return (
    <AuthShell>
      <AuthCard>
        <Suspense fallback={<p className="text-sm text-ml-slate">Đang tải...</p>}>
          <AcceptInvitationForm />
        </Suspense>
      </AuthCard>
    </AuthShell>
  );
}
