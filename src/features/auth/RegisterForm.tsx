"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import api from "@/lib/api";
import { writeRememberedTenant } from "@/lib/useStoreStatus";
import {
  AuthShell,
  AuthCard,
  AuthHeading,
  AuthField,
  PrimaryButton,
  OrDivider,
  SocialButtons,
} from "@/components/auth/auth-ui";
import { useAuthPageSession } from "./useAuthPageSession";
import {
  REGISTER_FIELD_MAP,
  REGISTER_OTP_FIELD_MAP,
  mapLaravelErrors,
  readApiError,
  registerOtpSchema,
  registerSchema,
  type RegisterFormValues,
  type RegisterOtpFormValues,
} from "@/lib/auth-storefront-schema";

const RESEND_COOLDOWN_SECONDS = 60;

const readRetryAfter = (error: unknown): number | undefined => {
  const value = (
    error as { response?: { data?: { retry_after?: unknown } } }
  ).response?.data?.retry_after;

  return typeof value === "number" && value > 0 ? Math.ceil(value) : undefined;
};

const buildDetailsPayload = (values: RegisterFormValues) => ({
  name: values.name.trim(),
  email: values.email.trim(),
  password: values.password,
  password_confirmation: values.password_confirmation,
});

export default function RegisterForm() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { status: sessionStatus, retry, complete } = useAuthPageSession();
  const [step, setStep] = useState<"details" | "otp">("details");
  const [otpEmail, setOtpEmail] = useState("");
  const [notice, setNotice] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [sendingOtp, setSendingOtp] = useState(false);

  const {
    register,
    handleSubmit,
    getValues,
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

  const otpForm = useForm<RegisterOtpFormValues>({
    resolver: zodResolver(registerOtpSchema),
    defaultValues: { otp: "" },
    mode: "onTouched",
  });
  const otpSubmitting = otpForm.formState.isSubmitting;

  const countingDown = cooldown > 0;

  useEffect(() => {
    if (!countingDown) return;

    const timer = window.setInterval(() => {
      setCooldown((current) => Math.max(0, current - 1));
    }, 1000);

    return () => window.clearInterval(timer);
  }, [countingDown]);

  const sendOtp = async (values: RegisterFormValues, resend: boolean) => {
    setSendingOtp(true);
    if (!resend) setNotice("");

    try {
      const payload = buildDetailsPayload(values);
      await api.post("/auth/register/otp", payload);

      setOtpEmail(payload.email);
      if (!resend) otpForm.reset({ otp: "" });
      setStep("otp");
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setNotice(
        resend
          ? "Đã gửi lại mã xác minh. Vui lòng kiểm tra email."
          : `Mã 6 số đã được gửi tới ${payload.email}.`,
      );
      toast.success(resend ? "Đã gửi lại mã xác minh." : "Đã gửi mã xác minh.");
    } catch (error: unknown) {
      const info = readApiError(error);
      // Never log the request body: it carries the password and OTP.
      console.error("registration OTP request failed", info.status ?? "network");
      const mapped = mapLaravelErrors(info.errors, REGISTER_FIELD_MAP);
      const detailFields = mapped.fields.filter((field) => field.path !== "otp");

      detailFields.forEach((field) => {
        setError(field.path as keyof RegisterFormValues, {
          type: "server",
          message: field.message,
        });
      });
      if (detailFields.length > 0) {
        setStep("details");
        setNotice("");
        if (step === "details") {
          setFocus(detailFields[0].path as keyof RegisterFormValues);
        }
      }

      const retryAfter = readRetryAfter(error);
      if (retryAfter !== undefined) setCooldown(retryAfter);

      toast.error(
        info.message ||
          mapped.unmapped[0] ||
          "Không thể gửi mã xác minh. Vui lòng thử lại.",
      );
    } finally {
      setSendingOtp(false);
    }
  };

  const onDetailsSubmit = handleSubmit(async (values) => {
    await sendOtp(values, false);
  });

  const handleResend = () => {
    void sendOtp(getValues(), true);
  };

  const handleChangeEmail = () => {
    setStep("details");
    otpForm.reset({ otp: "" });
    otpForm.clearErrors();
    setNotice("");
    setCooldown(0);
  };

  const onOtpSubmit = otpForm.handleSubmit(async (otpValues) => {
    const values = getValues();

    try {
      const response = await api.post<{ meta?: { token?: unknown } }>("/auth/register", {
        ...buildDetailsPayload(values),
        otp: otpValues.otp,
      });
      const token = response?.data?.meta?.token;

      complete();
      if (typeof token === "string" && token) {
        localStorage.setItem("access_token", token);
      }
      writeRememberedTenant(null);
      queryClient.clear();

      toast.success("Đăng ký thành công! Hãy tạo cửa hàng của bạn.");
      router.push("/auth/create-store");
    } catch (error: unknown) {
      const info = readApiError(error);
      // Never log the request body: it carries the password and OTP.
      console.error("registration failed", info.status ?? "network");
      const mapped = mapLaravelErrors(info.errors, {
        ...REGISTER_FIELD_MAP,
        ...REGISTER_OTP_FIELD_MAP,
      });
      const otpFields = mapped.fields.filter((field) => field.path === "otp");
      const detailFields = mapped.fields.filter((field) => field.path !== "otp");

      otpFields.forEach((field) => {
        otpForm.setError("otp", { type: "server", message: field.message });
      });
      detailFields.forEach((field) => {
        setError(field.path as keyof RegisterFormValues, {
          type: "server",
          message: field.message,
        });
      });

      if (detailFields.length > 0) {
        setStep("details");
        setNotice("");
      } else if (otpFields.length > 0) {
        otpForm.setFocus("otp");
      }

      toast.error(
        info.message || mapped.unmapped[0] || "Đã có lỗi xảy ra. Vui lòng thử lại.",
      );
    }
  });

  if (sessionStatus !== "ready") {
    return (
      <AuthShell>
        <AuthCard>
          {sessionStatus === "checking" ? (
            <div className="flex flex-col items-center gap-4 py-16 text-center">
              <Loader2 className="h-6 w-6 animate-spin text-slate-900" />
              <p className="text-sm text-slate-500">
                Đang kiểm tra phiên đăng nhập…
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
          title={step === "details" ? "Tạo tài khoản" : "Xác minh email"}
          subtitle={
            step === "details"
              ? "Bắt đầu xây dựng cửa hàng của bạn cùng Tenantify."
              : `Nhập mã 6 số đã gửi tới ${otpEmail}.`
          }
        />

        {step === "details" ? (
          <form className="mt-7 space-y-4" onSubmit={onDetailsSubmit} noValidate>
            <AuthField
              id="name"
              label="Họ và tên"
              type="text"
              autoComplete="name"
              required
              placeholder="Nguyễn Văn A"
              error={errors.name?.message}
              {...register("name")}
            />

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
              autoComplete="new-password"
              required
              placeholder="••••••••"
              hint="Tối thiểu 8 ký tự."
              error={errors.password?.message}
              {...register("password")}
            />

            <AuthField
              id="password_confirmation"
              label="Xác nhận mật khẩu"
              type="password"
              autoComplete="new-password"
              required
              placeholder="••••••••"
              error={errors.password_confirmation?.message}
              errorId="password-confirmation-error"
              {...register("password_confirmation")}
            />

            <div className="pt-1">
              <PrimaryButton
                type="submit"
                disabled={isSubmitting || sendingOtp}
                loading={isSubmitting || sendingOtp}
              >
                Gửi mã xác minh
              </PrimaryButton>
            </div>
          </form>
        ) : (
          <form className="mt-7 space-y-4" onSubmit={onOtpSubmit} noValidate>
            <div className="rounded-lg border border-ml-hairline bg-ml-surface px-3.5 py-3 text-sm leading-[1.5] text-ml-slate">
              Mã xác minh đã được gửi tới{" "}
              <strong className="font-medium text-ml-ink">{otpEmail}</strong>.
            </div>

            <Controller
              control={otpForm.control}
              name="otp"
              render={({ field }) => (
                <AuthField
                  id="otp"
                  label="Mã xác minh"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  maxLength={6}
                  required
                  placeholder="123456"
                  hint="Mã gồm 6 chữ số, hết hạn sau 10 phút."
                  error={otpForm.formState.errors.otp?.message}
                  name={field.name}
                  value={field.value}
                  onBlur={field.onBlur}
                  onChange={(event) =>
                    field.onChange(event.target.value.replace(/\D/g, "").slice(0, 6))
                  }
                  className="text-center text-lg tracking-[0.4em]"
                />
              )}
            />

            {notice ? (
              <div
                role="status"
                className="rounded-lg border border-ml-hairline bg-ml-surface px-3.5 py-3 text-sm leading-[1.5] text-ml-ink"
              >
                {notice}
              </div>
            ) : null}

            <div className="pt-1">
              <PrimaryButton
                type="submit"
                disabled={otpSubmitting}
                loading={otpSubmitting}
              >
                Tạo tài khoản
              </PrimaryButton>
            </div>

            <div className="flex items-center justify-between gap-3 text-[13px]">
              <button
                type="button"
                onClick={handleChangeEmail}
                className="font-medium text-ml-steel underline decoration-transparent underline-offset-4 transition-colors duration-150 hover:text-ml-ink hover:decoration-ml-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ml-mint"
              >
                Đổi email
              </button>
              <button
                type="button"
                onClick={handleResend}
                disabled={otpSubmitting || cooldown > 0}
                className="font-medium text-ml-ink underline decoration-ml-hairline underline-offset-4 transition-colors duration-150 hover:decoration-ml-ink disabled:cursor-not-allowed disabled:text-ml-muted disabled:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ml-mint"
              >
                Gửi lại mã{cooldown > 0 ? ` (${cooldown}s)` : ""}
              </button>
            </div>
          </form>
        )}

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
