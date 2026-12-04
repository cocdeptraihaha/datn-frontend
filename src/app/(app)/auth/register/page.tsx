"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import api from "@/lib/api";
import {
  AuthShell,
  AuthCard,
  AuthHeading,
  AuthField,
  PrimaryButton,
  OrDivider,
  SocialButtons,
} from "@/components/auth/auth-ui";
import {
  REGISTER_FIELD_MAP,
  mapLaravelErrors,
  readApiError,
  registerSchema,
  type RegisterFormValues,
} from "@/lib/auth-storefront-schema";

export default function RegisterPage() {
  const router = useRouter();

  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      password_confirmation: "",
    },
    mode: "onTouched",
  });

  const onSubmit = async (values: RegisterFormValues) => {
    try {
      await api.post("/auth/register", {
        name: values.name.trim(),
        email: values.email.trim(),
        password: values.password,
        password_confirmation: values.password_confirmation,
      });

      toast.success("Đăng ký thành công! Vui lòng đăng nhập.");

      // Đăng ký xong quay về trang đăng nhập; người dùng tự đăng nhập
      // rồi mới được chuyển tới trang tạo cửa hàng.
      setTimeout(() => router.push("/auth/login"), 1200);
    } catch (error: unknown) {
      const info = readApiError(error);
      const mapped = mapLaravelErrors(info.errors, REGISTER_FIELD_MAP);

      mapped.fields.forEach((field) => {
        setError(field.path as keyof RegisterFormValues, {
          type: "server",
          message: field.message,
        });
      });
      if (mapped.fields.length > 0) {
        setFocus(mapped.fields[0].path as keyof RegisterFormValues);
      }

      toast.error(
        info.message || mapped.unmapped[0] || "Đã có lỗi xảy ra. Vui lòng thử lại.",
      );
    }
  };

  return (
    <AuthShell>
      <AuthCard>
        <AuthHeading
          title="Tạo tài khoản"
          subtitle="Bắt đầu xây dựng cửa hàng của bạn cùng Tenantify."
        />

        <form className="mt-7 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
          <div>
            <AuthField
              id="name"
              label="Họ và tên"
              type="text"
              autoComplete="name"
              required
              placeholder="Nguyễn Văn A"
              aria-invalid={errors.name ? true : undefined}
              aria-describedby={errors.name ? "name-error" : undefined}
              {...register("name")}
            />
            {errors.name ? (
              <p id="name-error" role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
                {errors.name.message}
              </p>
            ) : null}
          </div>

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
              autoComplete="new-password"
              required
              placeholder="••••••••"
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
              placeholder="••••••••"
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
