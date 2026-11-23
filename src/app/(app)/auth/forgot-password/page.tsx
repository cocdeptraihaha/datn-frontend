"use client";

import { useState } from "react";
import Link from "next/link";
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

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLoading(true);

    try {
      await axios.post(`${getApiBaseUrl()}/auth/password/forgot`, { email });
      toast.success("Nếu email tồn tại, liên kết đặt lại mật khẩu đã được gửi.");
    } catch (error: unknown) {
      const message =
        (error as { response?: { data?: { message?: string } } }).response?.data
          ?.message || "Không thể gửi yêu cầu. Vui lòng thử lại.";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <AuthCard>
        <AuthHeading
          title="Quên mật khẩu"
          subtitle="Nhập email tài khoản quản trị để nhận liên kết đặt lại mật khẩu."
        />

        <form className="mt-7 space-y-4" onSubmit={handleSubmit}>
          <AuthField
            id="email"
            label="Email"
            type="email"
            name="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
          />

          <div className="pt-1">
            <PrimaryButton type="submit" disabled={loading} loading={loading}>
              Gửi liên kết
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
      </AuthCard>
    </AuthShell>
  );
}
