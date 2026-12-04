"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import axios from "axios";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import {
  AuthShell,
  AuthCard,
  AuthHeading,
  AuthField,
  PrimaryButton,
} from "@/components/auth/auth-ui";
import { getApiBaseUrl } from "@/lib/api";
import {
  RESET_PASSWORD_FIELD_MAP,
  mapLaravelErrors,
  readApiError,
  resetPasswordSchema,
  type ResetPasswordFormValues,
} from "@/lib/auth-storefront-schema";

function ResetForm() {
  const router = useRouter();
  const params = useSearchParams();

  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      token: params.get("token") ?? "",
      email: params.get("email") ?? "",
      password: "",
      password_confirmation: "",
    },
    mode: "onTouched",
  });

  const onSubmit = async (values: ResetPasswordFormValues) => {
    try {
      await axios.post(`${getApiBaseUrl()}/auth/password/reset`, {
        token: values.token.trim(),
        email: values.email.trim(),
        password: values.password,
        password_confirmation: values.password_confirmation,
      });
      toast.success("Đặt lại mật khẩu thành công. Vui lòng đăng nhập lại.");
      setTimeout(() => router.push("/auth/login"), 1200);
    } catch (error: unknown) {
      const info = readApiError(error);
      const mapped = mapLaravelErrors(info.errors, RESET_PASSWORD_FIELD_MAP);

      mapped.fields.forEach((field) => {
        setError(field.path as keyof ResetPasswordFormValues, {
          type: "server",
          message: field.message,
        });
      });
      if (mapped.fields.length > 0) {
        setFocus(mapped.fields[0].path as keyof ResetPasswordFormValues);
      }

      toast.error(
        info.message || mapped.unmapped[0] || "Liên kết không hợp lệ hoặc đã hết hạn.",
      );
    }
  };

  return (
    <>
      <AuthHeading
        title="Đặt lại mật khẩu"
        subtitle="Tạo mật khẩu mới cho tài khoản quản trị."
      />

      <form className="mt-7 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <input type="hidden" {...register("token")} />

        <div>
          <AuthField
            id="email"
            label="Email"
            type="email"
            autoComplete="email"
            required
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
            label="Mật khẩu mới"
            type="password"
            autoComplete="new-password"
            required
            hint="Tối thiểu 8 ký tự."
            aria-invalid={errors.password ? true : undefined}
            aria-describedby={errors.password ? "password-error" : undefined}
            {...register("password")}
          />
          {errors.password ? (
            <p id="password-error" role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
              {errors.password.message}
            </p>
          ) : null}
        </div>

        <div>
          <AuthField
            id="password_confirmation"
            label="Xác nhận mật khẩu"
            type="password"
            autoComplete="new-password"
            required
            aria-invalid={errors.password_confirmation ? true : undefined}
            aria-describedby={
              errors.password_confirmation ? "password-confirmation-error" : undefined
            }
            {...register("password_confirmation")}
          />
          {errors.password_confirmation ? (
            <p
              id="password-confirmation-error"
              role="alert"
              className="mt-1.5 text-xs font-medium text-rose-600"
            >
              {errors.password_confirmation.message}
            </p>
          ) : null}
        </div>

        <div className="pt-1">
          <PrimaryButton type="submit" disabled={isSubmitting} loading={isSubmitting}>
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
