"use client";

import { useSyncExternalStore } from "react";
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
} from "@/components/auth/auth-ui";
import { getApiBaseUrl, isPlatformHost } from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import {
  LOGIN_FIELD_MAP,
  loginSchema,
  mapLaravelErrors,
  readApiError,
  type LoginFormValues,
} from "@/lib/auth-storefront-schema";
import { adminDestination, type LoginUser } from "./loginDestination";
import { enterAdmin, useAuthPageSession } from "./useAuthPageSession";

// The hostname cannot change without a document navigation. Use a neutral
// server snapshot to keep hydration consistent even on the platform host.
const subscribeToHost = () => () => undefined;
const serverHost = () => null;

export default function LoginForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { status: sessionStatus, retry, complete } = useAuthPageSession();
  const platformLogin = useSyncExternalStore<boolean | null>(subscribeToHost, isPlatformHost, serverHost);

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

      complete();
      localStorage.setItem("access_token", token);

      queryClient.clear();

      toast.success("Đăng nhập thành công!");

      const destination = adminDestination(user);
      if (destination.message) toast.error(destination.message);
      enterAdmin(router, destination.url);
    } catch (error: unknown) {
      const info = readApiError(error);
      if (
        axios.isAxiosError(error) &&
        error.response?.status === 422 &&
        (info.message === "The provided credentials are incorrect." ||
          info.errors?.email?.[0] === "The provided credentials are incorrect.")
      ) {
        setError("email", {
          type: "server",
          message: "Email hoặc mật khẩu không đúng.",
        });
        setFocus("email");
        toast.error("Email hoặc mật khẩu không đúng.");
        return;
      }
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

  if (sessionStatus !== "ready") {
    return (
      <AuthShell>
        <AuthCard>
          {sessionStatus === "checking" ? (
            <div className="flex flex-col items-center gap-4 py-16 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-slate-900" />
              <p className="text-sm text-slate-500">
                {platformLogin === false ? "Đang mở cửa hàng của bạn…" : "Đang kiểm tra phiên đăng nhập…"}
              </p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-4 py-12 text-center">
              <p className="text-sm text-ml-slate">
                Không thể kiểm tra phiên đăng nhập. Vui lòng thử lại.
              </p>
              <PrimaryButton type="button" onClick={retry} className="max-w-[200px]">
                Thử lại
              </PrimaryButton>
            </div>
          )}
        </AuthCard>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <AuthCard>
        <AuthHeading
          title={platformLogin ? "Đăng nhập quản trị nền tảng" : "Đăng nhập"}
          subtitle={platformLogin ? "Dành cho tài khoản được cấp quyền quản trị nền tảng Tenantify." : "Chào mừng trở lại. Đăng nhập để tiếp tục quản lý cửa hàng của bạn."}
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

        {platformLogin ? (
          <p className="mt-7 text-center text-sm leading-[1.5] text-ml-slate">
            Tài khoản quản trị nền tảng được cấp bởi người quản trị có thẩm quyền.
          </p>
        ) : (
          <p className="mt-7 text-center text-sm leading-[1.5] text-ml-slate">
            Bạn mới sử dụng Tenantify?{" "}
            <Link
              href="/auth/register"
              className="font-medium text-ml-ink underline decoration-ml-hairline underline-offset-4 transition-colors duration-150 hover:decoration-ml-ink"
            >
              Tạo tài khoản
            </Link>
          </p>
        )}
      </AuthCard>
    </AuthShell>
  );
}
