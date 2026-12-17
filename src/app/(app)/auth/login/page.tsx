"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import axios from "axios";
import { useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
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
import { getApiBaseUrl, getPlatformHost, getRootDomain, isPlatformHost } from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import {
  LOGIN_FIELD_MAP,
  loginSchema,
  mapLaravelErrors,
  readApiError,
  type LoginFormValues,
} from "@/lib/auth-storefront-schema";
import {
  readRememberedTenant,
  resolveActiveTenantId,
  writeRememberedTenant,
} from "@/lib/useStoreStatus";

type LoginUser = {
  is_super_admin?: boolean;
  is_platform_user?: boolean;
  platform_role?: string | null;
  tenants?: Array<{
    id?: string;
    domains?: Array<{ domain?: string }>;
  }>;
};

type Router = ReturnType<typeof useRouter>;

/**
 * Tài khoản nền tảng gồm legacy `is_super_admin` và nhân sự nền tảng có
 * `platform_role` (`platform_viewer`, `platform_support`, ...). Nhân sự hạn chế
 * quyền vẫn vào cổng `/superadmin`; quyền từng màn hình do RBAC quyết định.
 */
const isPlatformAccount = (user: LoginUser): boolean =>
  Boolean(
    user.is_platform_user ||
      user.is_super_admin ||
      (typeof user.platform_role === "string" && user.platform_role.trim().length > 0),
  );

/**
 * Đích đến sau khi xác thực theo host:
 * - platform: tài khoản nền tảng (kể cả vai trò hạn chế) vào /superadmin.
 * - root: tài khoản nền tảng không giữ token ở root mà được chuyển sang platform.
 * - tài khoản cửa hàng chỉ đăng nhập ở root; token không dùng chéo host.
 */
const adminDestination = (user: LoginUser): { url: string; message?: string } => {
  const port = window.location.port ? `:${window.location.port}` : "";
  const originFor = (hostname: string) =>
    `${window.location.protocol}//${hostname}${port}`;
  const onPlatform = isPlatformHost();
  const tenants = user.tenants ?? [];

  if (isPlatformAccount(user)) {
    writeRememberedTenant(null);

    if (onPlatform) return { url: "/superadmin" };

    localStorage.removeItem("access_token");

    return {
      url: `${originFor(getPlatformHost())}/auth/login?switch=1`,
      message: "Vui lòng đăng nhập tài khoản nền tảng tại platform.",
    };
  }

  if (onPlatform) {
    localStorage.removeItem("access_token");
    writeRememberedTenant(null);

    return {
      url: `${originFor(getRootDomain())}/auth/login?switch=1`,
      message: "Tài khoản cửa hàng đăng nhập tại domain gốc.",
    };
  }

  // Keep the remembered shop only while it is still one of this account's
  // verified memberships; a single membership is selected automatically.
  writeRememberedTenant(resolveActiveTenantId(tenants, readRememberedTenant()));

  // Two or more memberships always go through the merchant store chooser.
  if (tenants.length > 1) {
    return { url: "/admin/select-store" };
  }

  if (tenants.length === 0) {
    return { url: "/onboarding" };
  }

  return { url: "/admin" };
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
  const queryClient = useQueryClient();
  const [sessionRejected, setSessionRejected] = useState(false);
  // Once this tab has authenticated, the freshly stored token must not trigger
  // the resume/redirect effect again before navigation unmounts the page.
  const [loginCompleted, setLoginCompleted] = useState(false);
  const rawResumableSession = useSyncExternalStore(
    subscribeToStorage,
    hasResumableSession,
    noSessionOnServer,
  );
  const canResumeSession = !loginCompleted && rawResumableSession;
  // Đang xác minh token cũ: hiển thị trạng thái chuyển trang thay vì form
  // đăng nhập — người đã đăng nhập không phải thấy lại màn hình login.
  const checkingSession = canResumeSession && !sessionRejected;

  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
    mode: "onTouched",
  });

  useEffect(() => {
    // Còn token nghĩa là phiên đăng nhập vẫn sống: xác minh rồi vào thẳng
    // Tổng quan thay vì bắt đăng nhập lại. `?switch=1` (đổi tài khoản) đã
    // được loại trừ trong canResumeSession.
    if (!canResumeSession) return;

    const token = localStorage.getItem("access_token");
    if (!token) return;

    let active = true;
    axios
      .get(`${getApiBaseUrl()}/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      })
      .then((response) => {
        if (!active) return;
        const user: LoginUser = unwrapData<LoginUser>(response.data);
        const destination = adminDestination(user);
        if (destination.message) toast.error(destination.message);
        enterAdmin(router, destination.url);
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

  const onSubmit = async (values: LoginFormValues) => {
    try {
      const response = await axios.post(
        `${getApiBaseUrl()}/auth/login`,
        { email: values.email.trim(), password: values.password },
        { headers: { "Content-Type": "application/json" } },
      );

      const { token } = response.data.meta as { token: string };
      // The login envelope already carries the authoritative UserResource with
      // this account's memberships, so avoid a second /auth/me round trip whose
      // failure could otherwise drop a multi-shop account on a random dashboard.
      const user = unwrapData<LoginUser>(response.data);

      localStorage.setItem("access_token", token);

      // A different account may log in on this tab: drop cached roles/data of
      // the preceding account before any provider reads them.
      queryClient.clear();

      // Stop the resume effect from re-validating the token we just stored.
      setLoginCompleted(true);

      toast.success("Đăng nhập thành công!");

      const destination = adminDestination(user);
      if (destination.message) toast.error(destination.message);
      enterAdmin(router, destination.url);
    } catch (error: unknown) {
      const info = readApiError(error);
      const mapped = mapLaravelErrors(info.errors, LOGIN_FIELD_MAP);

      mapped.fields.forEach((field) => {
        setError(field.path as keyof LoginFormValues, {
          type: "server",
          message: field.message,
        });
      });
      if (mapped.fields.length > 0) {
        setFocus(mapped.fields[0].path as keyof LoginFormValues);
      }

      toast.error(
        info.message || mapped.unmapped[0] || "Đăng nhập thất bại. Vui lòng kiểm tra lại.",
      );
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

        <form className="mt-7 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <div>
            <AuthField
              id="email"
              label="Email"
              type="email"
              autoComplete="email"
              required
              placeholder="you@example.com"
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? "email-error" : undefined}
              {...register("email")}
            />
            {errors.email ? (
              <p id="email-error" role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
                {errors.email.message}
              </p>
            ) : null}
          </div>

          <div>
            <AuthField
              id="password"
              label="Mật khẩu"
              type="password"
              autoComplete="current-password"
              required
              placeholder="••••••••"
              aria-invalid={errors.password ? true : undefined}
              aria-describedby={errors.password ? "password-error" : undefined}
              action={
                <Link
                  href="/auth/forgot-password"
                  className="text-[13px] font-medium text-ml-steel underline decoration-transparent underline-offset-4 transition-colors duration-150 hover:text-ml-ink hover:decoration-ml-ink"
                >
                  Quên mật khẩu?
                </Link>
              }
              {...register("password")}
            />
            {errors.password ? (
              <p id="password-error" role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
                {errors.password.message}
              </p>
            ) : null}
          </div>

          <div className="pt-1">
            <PrimaryButton type="submit" disabled={isSubmitting} loading={isSubmitting}>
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
