"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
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

interface UseCustomerOtpFlowOptions {
  requestOtp: (email: string) => Promise<unknown>;
  verifyOtp: (email: string, code: string) => Promise<unknown>;
  onVerified: () => void;
}

export function useCustomerOtpFlow({
  requestOtp,
  verifyOtp,
  onVerified,
}: UseCustomerOtpFlowOptions) {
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
      onVerified();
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

  const changeEmail = () => {
    setStep("email");
    codeForm.reset({ code: "" });
    setNotice("");
  };

  const resend = () => {
    void sendCode(confirmedEmail, true);
  };

  return {
    step,
    confirmedEmail,
    notice,
    submitting,
    emailForm,
    codeForm,
    code,
    handleRequest,
    handleVerify,
    changeEmail,
    resend,
  };
}
