"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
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
import { getApiBaseUrl, getRootDomain, TENANT_ID_KEY } from "@/lib/api";
import { unwrapData } from "@/lib/apiEnvelope";
import {
  ACCEPT_INVITATION_FIELD_MAP,
  acceptInvitationSchema,
  mapLaravelErrors,
  readApiError,
  type AcceptInvitationFormValues,
} from "@/lib/auth-storefront-schema";

function goToInvitedShop() {
  const port = window.location.port ? `:${window.location.port}` : "";
  window.location.replace(
    `${window.location.protocol}//${getRootDomain()}${port}/admin`,
  );
}

function AcceptInvitationForm() {
  const params = useSearchParams();

  const {
    register,
    handleSubmit,
    setError,
    setFocus,
    formState: { errors, isSubmitting },
  } = useForm<AcceptInvitationFormValues>({
    resolver: zodResolver(acceptInvitationSchema),
    defaultValues: {
      token: params.get("token") ?? "",
      email: params.get("email") ?? "",
      password: "",
      password_confirmation: "",
    },
    mode: "onTouched",
  });

  const onSubmit = async (values: AcceptInvitationFormValues) => {
    try {
      const response = await axios.post(
        `${getApiBaseUrl()}/auth/staff-invitations/accept`,
        {
          token: values.token.trim(),
          email: values.email.trim(),
          password: values.password,
          password_confirmation: values.password_confirmation,
        },
      );

      const data = unwrapData<{ tenant?: string }>(response.data);
      const token = (response.data.meta as { token?: string } | undefined)?.token;

      if (token && data?.tenant) {
        localStorage.setItem("access_token", token);
        localStorage.setItem(TENANT_ID_KEY, data.tenant);
      }

      toast.success("Bạn đã tham gia cửa hàng. Đang mở trang quản trị...");
      setTimeout(goToInvitedShop, 800);
    } catch (error: unknown) {
      const info = readApiError(error);
      // Never log the request body: it carries the password.
      console.error("staff invitation acceptance failed", info.status ?? "network");
      const mapped = mapLaravelErrors(info.errors, ACCEPT_INVITATION_FIELD_MAP);

      mapped.fields.forEach((field) => {
        setError(field.path as keyof AcceptInvitationFormValues, {
          type: "server",
          message: field.message,
        });
      });
      if (mapped.fields.length > 0) {
        setFocus(mapped.fields[0].path as keyof AcceptInvitationFormValues);
      }

      toast.error(
        info.message || mapped.unmapped[0] || "Liên kết không hợp lệ hoặc đã hết hạn.",
      );
    }
  };

  return (
    <>
      <AuthHeading
        title="Chấp nhận lời mời"
        subtitle="Tham gia cửa hàng với vai trò nhân viên và bắt đầu quản lý công việc được giao."
      />

      <form className="mt-7 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
        <input type="hidden" {...register("token")} />

        <div>
          <AuthField
            id="email"
            label="Email được mời"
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
            label="Mật khẩu"
            type="password"
            autoComplete="current-password"
            required
            hint="Tài khoản mới: đặt mật khẩu tối thiểu 8 ký tự. Tài khoản đã có: nhập mật khẩu hiện tại."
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
            hint="Chỉ cần khi tạo tài khoản mới."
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
            Chấp nhận lời mời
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

export default function AcceptInvitationPage() {
  return (
    <AuthShell>
      <AuthCard>
        <Suspense fallback={<p className="text-sm text-ml-slate">Đang tải...</p>}>
          <AcceptInvitationForm />
        </Suspense>
      </AuthCard>
    </AuthShell>
  );
}
