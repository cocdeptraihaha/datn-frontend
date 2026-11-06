"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import axios from "axios";
import { toast } from "sonner";
import {
  AuthShell,
  AuthCard,
  AuthHeading,
  AuthField,
  PrimaryButton,
  OrDivider,
  SocialButtons,
} from "@/components/auth/auth-ui";

export default function RegisterPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    password: "",
    password_confirmation: "",
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (formData.password !== formData.password_confirmation) {
      toast.error("Mật khẩu xác nhận không khớp");
      return;
    }

    setLoading(true);

    try {
      await axios.post("http://localhost:8000/api/auth/register", formData, {
        headers: { "Content-Type": "application/json" }
      });

      toast.success("Đăng ký thành công! Vui lòng đăng nhập.");

      // Đăng ký xong quay về trang đăng nhập; người dùng tự đăng nhập
      // rồi mới được chuyển tới trang tạo cửa hàng.
      setTimeout(() => router.push("/auth/login"), 1200);
    } catch (error: unknown) {
      const message = (error as { response?: { data?: { message?: string } } }).response?.data?.message || "Đã có lỗi xảy ra. Vui lòng thử lại.";
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell>
      <AuthCard>
        <AuthHeading
          title="Tạo tài khoản"
          subtitle="Bắt đầu xây dựng cửa hàng của bạn cùng Tenantify."
        />

        <form className="mt-7 space-y-4" onSubmit={handleSubmit}>
          <AuthField
            id="name"
            label="Họ và tên"
            type="text"
            name="name"
            autoComplete="name"
            required
            value={formData.name}
            onChange={handleChange}
            placeholder="Nguyễn Văn A"
          />

          <AuthField
            id="email"
            label="Email"
            type="email"
            name="email"
            autoComplete="email"
            required
            value={formData.email}
            onChange={handleChange}
            placeholder="you@example.com"
          />

          <AuthField
            id="password"
            label="Mật khẩu"
            type="password"
            name="password"
            autoComplete="new-password"
            required
            value={formData.password}
            onChange={handleChange}
            placeholder="••••••••"
            hint="Tối thiểu 8 ký tự."
          />

          <AuthField
            id="password_confirmation"
            label="Xác nhận mật khẩu"
            type="password"
            name="password_confirmation"
            autoComplete="new-password"
            required
            value={formData.password_confirmation}
            onChange={handleChange}
            placeholder="••••••••"
          />

          <div className="pt-1">
            <PrimaryButton type="submit" disabled={loading} loading={loading}>
              Tạo tài khoản
            </PrimaryButton>
          </div>
        </form>

        <OrDivider />

        <SocialButtons />

        <p className="mt-7 text-center text-sm leading-[1.5] text-ml-slate">
          Đã có tài khoản?{" "}
          <Link
            href="/auth/login"
            className="font-medium text-ml-ink underline decoration-ml-hairline underline-offset-4 transition-colors duration-150 hover:decoration-ml-ink"
          >
            Đăng nhập
          </Link>
        </p>
      </AuthCard>
    </AuthShell>
  );
}
