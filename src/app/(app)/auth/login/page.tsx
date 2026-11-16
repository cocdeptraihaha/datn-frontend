"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import axios from "axios";
import { Loader2 } from "lucide-react";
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

const AUTH_API = "http://localhost:8000/api";

type LoginUser = {
  is_super_admin?: boolean;
  tenants?: Array<{
    id?: string;
    domains?: Array<{ domain?: string }>;
  }>;
};

type Router = ReturnType<typeof useRouter>;

/**
 * Đích đến sau khi xác thực: superadmin hoặc Merchant Admin của cửa hàng đầu
 * tiên. Không bao giờ là trang đăng nhập — người có token hợp lệ vào thẳng
 * Tổng quan, chỉ nút Đăng xuất mới đưa về login.
 */
const adminDestination = (user: LoginUser, token: string): string => {
  if (user.is_super_admin) return "/superadmin";

  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "localhost";
  const port = window.location.port ? `:${window.location.port}` : "";

  const adminUrlFor = (hostname: string) => {
    if (window.location.hostname === hostname) return "/admin";
    const centralOrigin = encodeURIComponent(window.location.origin);
    return `${window.location.protocol}//${hostname}${port}/admin#access_token=${encodeURIComponent(token)}&central_origin=${centralOrigin}`;
  };

  const tenants = user.tenants ?? [];
  if (tenants.length > 0) {
    const tenant = tenants[0];
    const domain =
      tenant.domains?.[0]?.domain || `${tenant.id}.${rootDomain}`;
    return adminUrlFor(domain);
  }

  // Chưa có cửa hàng: ở lại host trung tâm, vì đứng trên subdomain của shop
  // khác sẽ khiến mọi API admin trả 403.
  if (isTenantHost()) return adminUrlFor(rootDomain);
  return "/admin";
};

/**
 * Vào admin bằng replace: trang auth không nằm lại trong history, nên Back
 * từ Tổng quan sẽ rời ứng dụng thay vì quay về màn hình đăng nhập.
 */
const enterAdmin = (router: Router, destination: string) => {
  if (destination.startsWith("/")) {
    router.replace(destination);
  } else {
    window.location.replace(destination);
  }
};

// localStorage chỉ tồn tại ở client. Snapshot phía server luôn là false để
// SSR và hydration khớp nhau, sau đó client tự cập nhật.
const subscribeToStorage = () => () => {};

const hasResumableSession = () => {
  if (typeof window === "undefined") return false;
  if (new URLSearchParams(window.location.search).get("switch") === "1") {
    return false;
  }
  return Boolean(localStorage.getItem("access_token"));
};

const noSessionOnServer = () => false;

export default function LoginPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [sessionRejected, setSessionRejected] = useState(false);
  const canResumeSession = useSyncExternalStore(
    subscribeToStorage,
    hasResumableSession,
    noSessionOnServer,
  );
  // Đang xác minh token cũ: hiển thị trạng thái chuyển trang thay vì form
  // đăng nhập — người đã đăng nhập không phải thấy lại màn hình login.
  const checkingSession = canResumeSession && !sessionRejected;
  const [formData, setFormData] = useState({
    email: "",
    password: "",
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  useEffect(() => {
    // Còn token nghĩa là phiên đăng nhập vẫn sống: xác minh rồi vào thẳng
    // Tổng quan thay vì bắt đăng nhập lại. `?switch=1` (đổi tài khoản) đã
    // được loại trừ trong canResumeSession.
    if (!canResumeSession) return;

    const token = localStorage.getItem("access_token");
    if (!token) return;

    let active = true;
    axios
      .get(`${AUTH_API}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((response) => {
        if (!active) return;
        const user: LoginUser = response.data.user ?? response.data;
        enterAdmin(router, adminDestination(user, token));
      })
      .catch(() => {
        if (!active) return;
        // Token hết hạn/bị thu hồi: dọn sạch để form đăng nhập hiển thị lại.
        localStorage.removeItem("access_token");
        setSessionRejected(true);
      });

    return () => {
      active = false;
    };
  }, [router, canResumeSession]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const response = await axios.post(`${AUTH_API}/auth/login`, formData, {
        headers: { "Content-Type": "application/json" }
      });

      const { token } = response.data;

      // Save token
      localStorage.setItem("access_token", token);

      toast.success("Đăng nhập thành công!");

      // Điều hướng tới Merchant Admin của cửa hàng đang có (hoặc Tổng quan
      // trung tâm nếu chưa có cửa hàng).
      checkUserStores(token);

    } catch (error: unknown) {
      const message = (error as { response?: { data?: { message?: string } } }).response?.data?.message || "Đăng nhập thất bại. Vui lòng kiểm tra lại.";
      toast.error(message);
      setLoading(false);
    }
  };

  const checkUserStores = async (token: string) => {
    try {
      const response = await axios.get(`${AUTH_API}/auth/me`, {
        headers: {
          "Authorization": `Bearer ${token}`
        }
      });

      const user: LoginUser = response.data.user ?? response.data;
      enterAdmin(router, adminDestination(user, token));
    } catch {
      enterAdmin(router, "/admin");
    }
  };

  if (checkingSession) {
    return (
      <AuthShell>
        <AuthCard>
          <div className="flex flex-col items-center gap-4 py-16 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-slate-900" />
            <p className="text-sm text-slate-500">
              Đang mở cửa hàng của bạn…
            </p>
          </div>
        </AuthCard>
      </AuthShell>
    );
  }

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
