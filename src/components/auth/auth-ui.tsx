"use client";

import Link from "next/link";
import SupportEmailLink from "@/components/SupportEmailLink";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";
import { Store, Loader2 } from "lucide-react";

export function AuthShell({
  children,
  wide = false,
}: {
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-ml-canvas px-6 text-ml-ink">
      <header className="flex justify-center pt-8">
        <Link href="/" className="inline-flex items-center gap-2.5" aria-label="Tenantify">
          <span className="flex h-7 w-7 items-center justify-center rounded-md bg-ml-ink">
            <Store className="h-4 w-4 text-ml-mint" strokeWidth={2} />
          </span>
          <span className="text-[17px] font-semibold tracking-tight">Tenantify</span>
        </Link>
      </header>

      <main className="flex flex-1 items-center justify-center py-10 sm:py-14">
        <div className={`w-full ${wide ? "max-w-[1040px]" : "max-w-[440px]"}`}>
          {children}
        </div>
      </main>

      <footer className="mx-auto w-full max-w-[560px] pb-8 text-center">
        <p className="text-[13px] leading-[1.5] text-ml-slate">
          Bạn cần trợ giúp?{" "}
          <SupportEmailLink
            label="Liên hệ hỗ trợ"
            className="text-ml-ink underline decoration-ml-hairline underline-offset-4 transition-colors duration-150 hover:decoration-ml-ink"
          />
        </p>
        <p className="mt-3 text-[12px] leading-[1.6] text-ml-slate">
          Tìm hiểu cách Tenantify xử lý thông tin tại{" "}
          <Link
            href="/privacy"
            className="font-medium text-ml-ink underline decoration-ml-slate underline-offset-4 transition-colors duration-150 hover:decoration-ml-ink focus-visible:rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ml-ink"
          >
            Chính sách bảo mật
          </Link>.
        </p>
      </footer>
    </div>
  );
}

export function AuthCard({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-ml-hairline bg-ml-canvas p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-8">
      {children}
    </div>
  );
}

export function AuthHeading({
  title,
  subtitle,
}: {
  title: string;
  subtitle: string;
}) {
  return (
    <div>
      <h1 className="text-[28px] font-semibold leading-[1.25] text-ml-ink">{title}</h1>
      <p className="mt-2 text-base leading-[1.5] text-ml-slate">{subtitle}</p>
    </div>
  );
}

export const inputClass =
  "h-11 w-full rounded-lg border border-ml-hairline bg-ml-canvas px-3.5 text-sm text-ml-ink outline-none transition-[border-color,box-shadow] duration-150 placeholder:text-ml-muted focus:border-ml-mint focus:shadow-[inset_0_0_0_1px_var(--color-ml-mint)] sm:h-10";

type AuthFieldProps = {
  id: string;
  label: string;
  action?: ReactNode;
  hint?: string;
  error?: string;
  errorId?: string;
} & InputHTMLAttributes<HTMLInputElement>;

export function AuthField({
  id,
  label,
  action,
  hint,
  error,
  errorId,
  className = "",
  ...inputProps
}: AuthFieldProps) {
  const resolvedErrorId = error ? (errorId ?? `${id}-error`) : undefined;
  const describedBy = inputProps["aria-describedby"] ?? resolvedErrorId;

  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-ml-ink">
          {label}
        </label>
        {action}
      </div>
      <input
        id={id}
        {...inputProps}
        aria-invalid={error ? true : inputProps["aria-invalid"]}
        aria-describedby={describedBy}
        className={`${inputClass} ${className}`}
      />
      {hint ? (
        <p className="mt-1.5 text-[13px] leading-[1.4] text-ml-stone">{hint}</p>
      ) : null}
      {error ? (
        <p
          id={resolvedErrorId}
          role="alert"
          className="mt-1.5 text-xs font-medium text-rose-600"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function PrimaryButton({
  loading,
  children,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button
      {...props}
      className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-ml-ink px-5 text-sm font-medium text-white transition-colors duration-150 active:bg-ml-charcoal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ml-mint focus-visible:ring-offset-2 focus-visible:ring-offset-ml-canvas disabled:cursor-not-allowed disabled:bg-ml-hairline disabled:text-ml-muted sm:h-10 ${className}`}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : children}
    </button>
  );
}
