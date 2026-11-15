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
  PasskeyButton,
} from "@/components/auth/auth-ui";
import { isTenantHost } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await axios.post("http://localhost:8000/api/auth/login", formData, {
        headers: { "Content-Type": "application/json" }
      });

      const { token } = response.data;

      // Save token
      localStorage.setItem("access_token", token);

      toast.success("Đăng nhập thành công!");

      // Tạm thời chuyển về trang tạo store. Thực tế có thể check API me() xem user đã có store chưa
      // Nếu có store rồi, chuyển tới subdomain store đó
      // Nếu chưa có, chuyển tới trang tạo store
      checkUserStores(token);

    } catch (error: unknown) {
      const message = (error as { response?: { data?: { message?: string } } }).response?.data?.message || "Đăng nhập thất bại. Vui lòng kiểm tra lại.";
      toast.error(message);
      setLoading(false);
    }
  };

  const checkUserStores = async (token: string) => {
    try {
      const response = await axios.get("http://localhost:8000/api/auth/me", {
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });

      const user = response.data.user ?? response.data;
      if (user.is_super_admin) {
        router.push("/superadmin");
        return;
      }
      const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost";
      const port = window.location.port ? `:${window.location.port}` : "";
      const origin = window.location.protocol;

      // localStorage tách theo origin: khi sang subdomain cửa hàng, token phải
      // được chuyển qua URL fragment để origin mới lưu lại và dùng ngay.
      const adminUrlFor = (hostname: string) => {
        if (window.location.hostname === hostname) {
          return "/admin";
        }
        const centralOrigin = encodeURIComponent(window.location.origin);
        return `${origin}//${hostname}${port}/admin#access_token=${encodeURIComponent(token)}&central_origin=${centralOrigin}`;
      };

      if (user.tenants && user.tenants.length > 0) {
        // Tenant roles (owner/admin/staff) share the Merchant Admin entry point.
        // Điều hướng theo domain thật của cửa hàng thay vì ghép cứng
        // `${id}.localhost:3000`.
        const tenant = user.tenants[0];
        const domain =
          tenant.domains?.[0]?.domain || `${tenant.id}.${rootDomain}`;
        router.push(adminUrlFor(domain));
      } else if (isTenantHost()) {
        // Người dùng chưa có cửa hàng: đưa về host trung tâm. Ở lại subdomain
        // của cửa hàng khác sẽ khiến mọi API admin trả 403.
        router.push(adminUrlFor(rootDomain));
      } else {
        // Người dùng mới chưa có cửa hàng: vào thẳng dashboard,
        // việc tạo cửa hàng sẽ được gợi ý từ đó.
        router.push("/admin");
      }
    } catch {
      router.push("/admin");
    }
  };

  return (
    <AuthShell>
      <AuthCard>
        <AuthHeading
          title="Đăng nhập"
          subtitle="Chào mừng trở lại. Đăng nhập để tiếp tục quản lý cửa hàng của bạn."
        />

        <form className="mt-7 space-y-4" onSubmit={handleSubmit}>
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
            autoComplete="current-password"
            required
            value={formData.password}
            onChange={handleChange}
            placeholder="••••••••"
            action={
              <button
                type="button"
                onClick={() =>
                  toast.info("Khôi phục mật khẩu chưa được hỗ trợ trên hệ thống.")
                }
                className="text-[13px] font-medium text-ml-steel underline decoration-transparent underline-offset-4 transition-colors duration-150 hover:text-ml-ink hover:decoration-ml-ink"
              >
                Quên mật khẩu?
              </button>
            }
          />

          <div className="pt-1">
            <PrimaryButton type="submit" disabled={loading} loading={loading}>
              Đăng nhập
            </PrimaryButton>
          </div>
        </form>

        <OrDivider />

        <PasskeyButton
          onClick={() =>
            toast.info("Đăng nhập bằng mã khóa chưa được hỗ trợ trên hệ thống.")
          }
        />

        <SocialButtons />

        <p className="mt-7 text-center text-sm leading-[1.5] text-ml-slate">
          Bạn mới sử dụng Tenantify?{" "}
          <Link
            href="/auth/register"
            className="font-medium text-ml-ink underline decoration-ml-hairline underline-offset-4 transition-colors duration-150 hover:decoration-ml-ink"
          >
            Tạo tài khoản
          </Link>
        </p>
      </AuthCard>
    </AuthShell>
  );
}
