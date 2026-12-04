"use client";

import Link from "next/link";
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
  FORGOT_PASSWORD_FIELD_MAP,
  forgotPasswordSchema,
  mapLaravelErrors,
  readApiError,
  type ForgotPasswordFormValues,
} from "@/lib/auth-storefront-schema";

export default function ForgotPasswordPage() {
  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
    mode: "onTouched",
  });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    try {
      await axios.post(`${getApiBaseUrl()}/auth/password/forgot`, {
        email: values.email.trim(),
      });
      toast.success("Nếu email tồn tại, liên kết đặt lại mật khẩu đã được gửi.");
    } catch (error: unknown) {
      const info = readApiError(error);
      const mapped = mapLaravelErrors(info.errors, FORGOT_PASSWORD_FIELD_MAP);

      mapped.fields.forEach((field) => {
        setError(field.path as keyof ForgotPasswordFormValues, {
          type: "server",
          message: field.message,
        });
      });
      if (mapped.fields.length > 0) {
        setFocus(mapped.fields[0].path as keyof ForgotPasswordFormValues);
      }

      toast.error(
        info.message || mapped.unmapped[0] || "Không thể gửi yêu cầu. Vui lòng thử lại.",
      );
    }
  };

  return (
    <AuthShell>
      <AuthCard>
        <AuthHeading
          title="Quên mật khẩu"
          subtitle="Nhập email tài khoản quản trị để nhận liên kết đặt lại mật khẩu."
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

          <div className="pt-1">
            <PrimaryButton type="submit" disabled={isSubmitting} loading={isSubmitting}>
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
