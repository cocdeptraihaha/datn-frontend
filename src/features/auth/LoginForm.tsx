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
import { getApiBaseUrl } from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import {
  LOGIN_FIELD_MAP,
  loginSchema,
  mapLaravelErrors,
  readApiError,
  type LoginFormValues,
} from "@/lib/auth-storefront-schema";
import { adminDestination, type LoginUser } from "./loginDestination";

type Router = ReturnType<typeof useRouter>;

const enterAdmin = (router: Router, destination: string) => {
  if (destination.startsWith("/")) {
    router.replace(destination);
  } else {
    window.location.replace(destination);
  }
};

const subscribeToStorage = () => () => {};

const hasResumableSession = () => {
  if (typeof window === "undefined") return false;
  if (new URLSearchParams(window.location.search).get("switch") === "1") {
    return false;
  }
  return Boolean(localStorage.getItem("access_token"));
};

const noSessionOnServer = () => false;

export default function LoginForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const [sessionRejected, setSessionRejected] = useState(false);
  const [loginCompleted, setLoginCompleted] = useState(false);
  const rawResumableSession = useSyncExternalStore(
    subscribeToStorage,
    hasResumableSession,
    noSessionOnServer,
  );
  const canResumeSession = !loginCompleted && rawResumableSession;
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

      queryClient.clear();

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
          <AuthField
            id="email"
            label="Email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
            error={errors.email?.message}
            {...register("email")}
          />

          <AuthField
            id="password"
            label="Mật khẩu"
            type="password"
            autoComplete="current-password"
            required
            placeholder="••••••••"
            error={errors.password?.message}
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
