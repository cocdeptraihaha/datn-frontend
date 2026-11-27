"use client";

import { FormEvent, useState } from "react";
import { ArrowLeft, ArrowRight, KeyRound, Loader2, LogIn, Mail } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { AuthField, AuthNotice, authPrimaryButtonClass } from "./AuthFields";
import { useCustomerAuth } from "./CustomerAuthProvider";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

interface ApiErrorInfo {
  message: string;
  status?: number;
}

const parseApiError = (error: unknown, fallback: string): ApiErrorInfo => {
  const response = (
    error as {
      response?: {
        status?: number;
        data?: { message?: string; errors?: Record<string, string[]> };
      };
    }
  ).response;
  const data = response?.data;
  const firstError = data?.errors
    ? Object.values(data.errors).flat()[0]
    : undefined;

  return {
    message: firstError || data?.message || fallback,
    status: response?.status,
  };
};

interface CustomerLoginDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CustomerLoginDialog({ open, onOpenChange }: CustomerLoginDialogProps) {
  const { requestOtp, verifyOtp } = useCustomerAuth();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [emailError, setEmailError] = useState("");
  const [codeError, setCodeError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const requestCode = async (resend = false) => {
    const value = email.trim();

    if (!EMAIL_PATTERN.test(value)) {
      setEmailError("Email không đúng định dạng.");
      return;
    }

    setSubmitting(true);
    setEmailError("");
    setCodeError("");

    try {
      await requestOtp(value);
      setEmail(value);
      setCode("");
      setStep("code");
      setNotice(
        resend
          ? "Đã gửi lại mã đăng nhập. Vui lòng kiểm tra email."
          : `Mã 6 số đã được gửi tới ${value}.`,
      );
      toast.success(resend ? "Đã gửi lại mã đăng nhập." : "Đã gửi mã đăng nhập.");
    } catch (error: unknown) {
      const { message, status } = parseApiError(
        error,
        "Không thể gửi mã đăng nhập. Vui lòng thử lại.",
      );

      if (status === 422) {
        setEmailError(message);
      } else {
        toast.error(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequest = (event: FormEvent) => {
    event.preventDefault();
    void requestCode(false);
  };

  const handleVerify = async (event: FormEvent) => {
    event.preventDefault();

    if (!/^\d{6}$/.test(code)) {
      setCodeError("Vui lòng nhập đủ 6 chữ số.");
      return;
    }

    setSubmitting(true);
    setCodeError("");

    try {
      await verifyOtp(email.trim(), code);
      toast.success("Đăng nhập thành công.");
      onOpenChange(false);
    } catch (error: unknown) {
      const { message, status } = parseApiError(
        error,
        "Mã đăng nhập không đúng hoặc đã hết hạn.",
      );

      if (status === 422) {
        setCodeError(message);
      } else {
        toast.error(message);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md rounded-[2rem] border-slate-200/70 bg-tenant-surface p-6 shadow-xl shadow-slate-900/[0.08] sm:p-8">
        <DialogHeader>
          <span className="sf-tint mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl text-tenant-primary ring-1 ring-tenant-primary/10">
            {step === "email" ? <LogIn className="h-5 w-5" /> : <KeyRound className="h-5 w-5" />}
          </span>
          <DialogTitle className="text-2xl font-black tracking-tight text-tenant-foreground">
            {step === "email" ? "Đăng nhập" : "Nhập mã xác minh"}
          </DialogTitle>
          <DialogDescription className="text-sm leading-relaxed text-slate-500">
            {step === "email"
              ? "Nhập email để nhận mã đăng nhập. Không cần mật khẩu."
              : `Nhập mã 6 số đã gửi tới ${email}.`}
          </DialogDescription>
        </DialogHeader>

        {step === "email" ? (
          <form onSubmit={handleRequest} className="mt-2 space-y-4" noValidate>
            <AuthField
              label="Email"
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              placeholder="ban@vidu.com"
              autoFocus
              required
              icon={<Mail />}
              error={emailError}
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);
                if (emailError) setEmailError("");
              }}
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

            <p className="text-center text-xs leading-relaxed text-slate-500">
              Chưa có tài khoản? Tài khoản được tạo tự động ở lần đăng nhập đầu tiên.
            </p>
          </form>
        ) : (
          <form onSubmit={handleVerify} className="mt-2 space-y-4" noValidate>
            <AuthField
              label="Mã đăng nhập"
              name="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6}"
              placeholder="123456"
              maxLength={6}
              autoFocus
              required
              icon={<KeyRound />}
              error={codeError}
              value={code}
              onChange={(event) => {
                setCode(event.target.value.replace(/\D/g, "").slice(0, 6));
                if (codeError) setCodeError("");
              }}
              className="text-center text-lg tracking-[0.4em]"
            />

            {notice ? <AuthNotice tone="success">{notice}</AuthNotice> : null}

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
                  setCode("");
                  setCodeError("");
                  setNotice("");
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded text-slate-500 hover:text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Đổi email
              </button>
              <button
                type="button"
                onClick={() => void requestCode(true)}
                disabled={submitting}
                className="cursor-pointer rounded text-tenant-primary hover:underline disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary"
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
