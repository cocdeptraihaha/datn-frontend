"use client";

import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Loader2,
  LogIn,
  Mail,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AuthField, authPrimaryButtonClass } from "./AuthFields";
import { useCustomerAuth } from "./CustomerAuthProvider";
import { useStorefrontTheme } from "./StorefrontThemeProvider";
import { getStorefrontThemeStyle } from "@/lib/storefront-theme";
import {
  customerOtpCodeSchema,
  customerOtpEmailSchema,
  readApiError,
  type CustomerOtpCodeValues,
  type CustomerOtpEmailValues,
} from "@/lib/auth-storefront-schema";

const firstError = (errors: Record<string, string[] | string> | undefined) => {
  if (!errors) return undefined;
  return Object.values(errors).flat()[0];
};

interface CustomerLoginDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CustomerLoginDialog({ open, onOpenChange }: CustomerLoginDialogProps) {
  const { requestOtp, verifyOtp } = useCustomerAuth();
  const { theme } = useStorefrontTheme();
  const [step, setStep] = useState<"email" | "code">("email");
  const [confirmedEmail, setConfirmedEmail] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const emailForm = useForm<CustomerOtpEmailValues>({
    resolver: zodResolver(customerOtpEmailSchema),
    defaultValues: { email: "" },
    mode: "onTouched",
  });

  const codeForm = useForm<CustomerOtpCodeValues>({
    resolver: zodResolver(customerOtpCodeSchema),
    defaultValues: { code: "" },
    mode: "onTouched",
  });

  const code = useWatch({ control: codeForm.control, name: "code" }) ?? "";

  // Send (or resend) the login code. Resend reuses the address already verified
  // on the email step so the user can't silently switch mailboxes mid-flow.
  const sendCode = async (email: string, resend: boolean) => {
    setSubmitting(true);
    setNotice("");

    try {
      await requestOtp(email);
      setConfirmedEmail(email);
      codeForm.reset({ code: "" });
      setStep("code");
      setNotice(
        resend
          ? "Đã gửi lại mã đăng nhập. Vui lòng kiểm tra email."
          : `Mã 6 số đã được gửi tới ${email}.`,
      );
      toast.success(resend ? "Đã gửi lại mã đăng nhập." : "Đã gửi mã đăng nhập.");
    } catch (error: unknown) {
      const info = readApiError(error);
      const message =
        firstError(info.errors) ||
        info.message ||
        "Không thể gửi mã đăng nhập. Vui lòng thử lại.";

      if (info.status === 422) {
        emailForm.setError("email", { type: "server", message });
      } else {
        toast.error(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequest = emailForm.handleSubmit(async (values) => {
    await sendCode(values.email.trim(), false);
  });

  const handleVerify = codeForm.handleSubmit(async (values) => {
    setSubmitting(true);

    try {
      await verifyOtp(confirmedEmail, values.code);
      toast.success("Đăng nhập thành công.");
      onOpenChange(false);
    } catch (error: unknown) {
      const info = readApiError(error);
      const message =
        firstError(info.errors) ||
        info.message ||
        "Mã đăng nhập không đúng hoặc đã hết hạn.";

      if (info.status === 422) {
        codeForm.setError("code", { type: "server", message });
      } else {
        toast.error(message);
      }
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        style={getStorefrontThemeStyle(theme)}
        className="sf-hairline max-w-md rounded-[2rem] bg-tenant-surface p-6 text-tenant-foreground shadow-xl shadow-slate-900/[0.08] sm:p-8 [&>button]:text-tenant-foreground! [&_label]:text-tenant-foreground"
      >
        <DialogHeader>
          <span className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-tenant-primary text-tenant-primary-foreground ring-1 ring-tenant-primary/20">
            {step === "email" ? <LogIn className="h-5 w-5" /> : <KeyRound className="h-5 w-5" />}
          </span>
          <DialogTitle className="text-2xl font-black tracking-tight text-tenant-foreground">
            {step === "email" ? "Đăng nhập" : "Nhập mã xác minh"}
          </DialogTitle>
          <DialogDescription className="sf-muted text-sm leading-relaxed">
            {step === "email"
              ? "Nhập email để nhận mã đăng nhập. Không cần mật khẩu."
              : `Nhập mã 6 số đã gửi tới ${confirmedEmail}.`}
          </DialogDescription>
        </DialogHeader>

        {step === "email" ? (
          <form onSubmit={handleRequest} className="mt-2 space-y-4" noValidate>
            <Controller
              control={emailForm.control}
              name="email"
              render={({ field }) => (
                <AuthField
                  label="Email"
                  type="email"
                  name={field.name}
                  autoComplete="email"
                  inputMode="email"
                  placeholder="ban@vidu.com"
                  autoFocus
                  required
                  icon={<Mail />}
                  error={emailForm.formState.errors.email?.message}
                  value={field.value}
                  onBlur={field.onBlur}
                  onChange={(event) => field.onChange(event.target.value)}
                />
              )}
            />

            <div className="pt-1">
              <button type="submit" disabled={submitting} className={authPrimaryButtonClass}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Đang gửi mã...
                  </>
                ) : (
                  <>
                    Gửi mã đăng nhập
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>

            <p className="sf-muted text-center text-xs leading-relaxed">
              Chưa có tài khoản? Tài khoản được tạo tự động ở lần đăng nhập đầu tiên.
            </p>
          </form>
        ) : (
          <form onSubmit={handleVerify} className="mt-2 space-y-4" noValidate>
            <Controller
              control={codeForm.control}
              name="code"
              render={({ field }) => (
                <AuthField
                  label="Mã đăng nhập"
                  name={field.name}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]{6}"
                  placeholder="123456"
                  maxLength={6}
                  autoFocus
                  required
                  icon={<KeyRound />}
                  error={codeForm.formState.errors.code?.message}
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
                className="sf-tint flex items-start gap-2.5 rounded-xl px-3.5 py-3 text-sm text-tenant-foreground"
              >
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-tenant-foreground" />
                <p className="leading-snug">{notice}</p>
              </div>
            ) : null}

            <div className="pt-1">
              <button
                type="submit"
                disabled={submitting || code.length !== 6}
                className={authPrimaryButtonClass}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Đang xác minh...
                  </>
                ) : (
                  <>
                    Đăng nhập
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>

            <div className="flex items-center justify-between gap-3 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setStep("email");
                  codeForm.reset({ code: "" });
                  setNotice("");
                }}
                className="sf-muted inline-flex cursor-pointer items-center gap-1.5 rounded hover:text-tenant-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Đổi email
              </button>
              <button
                type="button"
                onClick={() => void sendCode(confirmedEmail, true)}
                disabled={submitting}
                className="cursor-pointer rounded text-tenant-foreground underline underline-offset-2 hover:text-tenant-foreground disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
              >
                Gửi lại mã
              </button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
