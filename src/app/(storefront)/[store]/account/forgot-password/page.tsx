"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { ArrowLeft, KeyRound, Loader2, Mail } from "lucide-react";
import customerApi from "@/lib/customerApi";
import StorefrontAuthShell from "@/components/storefront/StorefrontAuthShell";
import {
  AuthField,
  AuthNotice,
  authLinkClass,
  authPrimaryButtonClass,
} from "@/components/storefront/AuthFields";

interface Feedback {
  tone: "success" | "error";
  text: string;
}

export default function CustomerForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [feedback, setFeedback] = useState<Feedback | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    setFeedback(null);

    try {
      await customerApi.post("/customer/password/forgot", { email });
      setFeedback({
        tone: "success",
        text: "Nếu email tồn tại, liên kết đặt lại mật khẩu đã được gửi. Hãy kiểm tra hộp thư của bạn.",
      });
    } catch {
      setFeedback({
        tone: "error",
        text: "Không thể gửi yêu cầu. Vui lòng thử lại sau ít phút.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <StorefrontAuthShell>
      <div className="rounded-[2rem] border border-slate-200/70 bg-white p-6 shadow-xl shadow-slate-900/[0.06] sm:p-8">
        <div className="mb-6">
          <span className="sf-tint mb-4 inline-flex h-11 w-11 items-center justify-center rounded-2xl text-tenant-primary ring-1 ring-tenant-primary/10">
            <KeyRound className="h-5 w-5" />
          </span>
          <h1 className="text-2xl font-black tracking-tight text-slate-900">Quên mật khẩu</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-500">
            Nhập email tài khoản để nhận liên kết đặt lại mật khẩu.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" aria-busy={submitting}>
          <AuthField
            label="Email"
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            placeholder="ban@vidu.com"
            required
            icon={<Mail />}
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              if (feedback) setFeedback(null);
            }}
          />

          {feedback ? <AuthNotice tone={feedback.tone}>{feedback.text}</AuthNotice> : null}

          <div className="pt-1">
            <button type="submit" disabled={submitting} className={authPrimaryButtonClass}>
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Đang gửi...
                </>
              ) : (
                "Gửi liên kết đặt lại"
              )}
            </button>
          </div>
        </form>

        <p className="mt-6 border-t border-slate-100 pt-5 text-center text-sm">
          <Link
            href="/account/login"
            className={`inline-flex items-center gap-1.5 ${authLinkClass}`}
          >
            <ArrowLeft className="h-4 w-4" />
            Quay lại đăng nhập
          </Link>
        </p>
      </div>
    </StorefrontAuthShell>
  );
}
