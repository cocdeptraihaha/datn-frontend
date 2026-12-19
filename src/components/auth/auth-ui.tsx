"use client";

import Link from "next/link";
import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";
import { Store, Loader2, KeyRound } from "lucide-react";
import { toast } from "sonner";

function GoogleIcon() {
  return (
    <svg viewBox="0 0 48 48" className="h-[18px] w-[18px]" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="#0f0f0e" aria-hidden="true">
      <path d="M18.71 19.5C17.88 20.74 17 21.95 15.66 21.97C14.32 22 13.89 21.18 12.37 21.18C10.84 21.18 10.37 21.95 9.09997 22C7.78997 22.05 6.79997 20.68 5.95997 19.47C4.24997 17 2.93997 12.45 4.69997 9.39C5.56997 7.87 7.12997 6.91 8.81997 6.88C10.1 6.86 11.32 7.75 12.11 7.75C12.89 7.75 14.37 6.68 15.92 6.84C16.57 6.87 18.39 7.1 19.56 8.82C19.47 8.88 17.39 10.1 17.41 12.63C17.44 15.65 20.06 16.66 20.09 16.67C20.06 16.74 19.67 18.11 18.71 19.5ZM13 3.5C13.73 2.67 14.94 2.04 15.94 2C16.07 3.17 15.6 4.35 14.9 5.19C14.21 6.04 13.07 6.7 11.95 6.61C11.8 5.46 12.36 4.26 13 3.5Z" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="#1877F2" aria-hidden="true">
      <path d="M24 12a12 12 0 1 0-13.88 11.85v-8.38h-3.13V12h3.13V9.36c0-3.1 1.84-4.8 4.66-4.8 1.35 0 2.77.24 2.77.24v3.04h-1.56c-1.53 0-2.01.95-2.01 1.93V12h3.42l-.55 3.47h-2.87v8.38A12 12 0 0 0 24 12Z" />
    </svg>
  );
}

function WhatsAppIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="#25D366" aria-hidden="true">
      <path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2 22l5.25-1.38a9.9 9.9 0 0 0 4.79 1.22h.01c5.46 0 9.9-4.45 9.9-9.91 0-2.65-1.03-5.14-2.9-7.01A9.82 9.82 0 0 0 12.04 2Zm0 18.13h-.01a8.2 8.2 0 0 1-4.19-1.15l-.3-.18-3.12.82.83-3.04-.2-.31a8.19 8.19 0 0 1-1.26-4.37c0-4.54 3.7-8.24 8.25-8.24a8.2 8.2 0 0 1 5.83 2.42 8.19 8.19 0 0 1 2.41 5.83c0 4.54-3.7 8.22-8.24 8.22Zm4.52-6.16c-.25-.12-1.47-.72-1.69-.8-.23-.08-.39-.12-.56.12-.16.25-.64.8-.78.97-.14.16-.29.18-.54.06-.25-.12-1.05-.39-1.99-1.23-.74-.66-1.24-1.47-1.38-1.72-.15-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.14.16-.25.25-.41.08-.16.04-.31-.02-.43-.06-.12-.56-1.34-.76-1.84-.2-.48-.41-.42-.56-.42l-.48-.01c-.16 0-.43.06-.66.31-.23.25-.86.85-.86 2.07 0 1.22.89 2.4 1.01 2.56.12.16 1.75 2.67 4.23 3.75.59.25 1.05.41 1.41.52.59.19 1.13.16 1.56.1.47-.07 1.47-.6 1.68-1.18.21-.58.21-1.08.14-1.18-.06-.11-.22-.17-.47-.29Z" />
    </svg>
  );
}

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
          <a
            href="mailto:support@tenantify.vn"
            className="text-ml-ink underline decoration-ml-hairline underline-offset-4 transition-colors duration-150 hover:decoration-ml-ink"
          >
            Liên hệ hỗ trợ
          </a>
        </p>
        <p className="mt-3 text-[12px] leading-[1.6] text-ml-stone">
          Bằng việc tiếp tục, bạn đồng ý với{" "}
          <a
            href="#"
            className="underline decoration-ml-hairline underline-offset-4 transition-colors duration-150 hover:text-ml-charcoal hover:decoration-ml-charcoal"
          >
            Điều khoản
          </a>{" "}
          và{" "}
          <a
            href="#"
            className="underline decoration-ml-hairline underline-offset-4 transition-colors duration-150 hover:text-ml-charcoal hover:decoration-ml-charcoal"
          >
            Chính sách bảo mật
          </a>{" "}
          của Tenantify.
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

export function SecondaryButton({
  children,
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-ml-hairline bg-transparent px-5 text-sm font-medium text-ml-ink transition-colors duration-150 active:bg-ml-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ml-mint focus-visible:ring-offset-2 focus-visible:ring-offset-ml-canvas sm:h-10 ${className}`}
    >
      {children}
    </button>
  );
}

export function OrDivider() {
  return (
    <div className="my-5 flex items-center gap-3">
      <span className="h-px flex-1 bg-ml-hairline" />
      <span className="text-[13px] leading-[1.4] text-ml-steel">hoặc</span>
      <span className="h-px flex-1 bg-ml-hairline" />
    </div>
  );
}

const PROVIDERS = [
  { name: "Google", icon: <GoogleIcon /> },
  { name: "Apple", icon: <AppleIcon /> },
  { name: "Facebook", icon: <FacebookIcon /> },
  { name: "WhatsApp", icon: <WhatsAppIcon /> },
];

export function SocialButtons() {
  return (
    <div className="mt-3 flex items-center justify-center gap-3">
      {PROVIDERS.map((provider) => (
        <button
          key={provider.name}
          type="button"
          aria-label={`Đăng nhập bằng ${provider.name}`}
          onClick={() =>
            toast.info(`Đăng nhập bằng ${provider.name} chưa được hỗ trợ trên hệ thống.`)
          }
          className="flex h-10 w-10 items-center justify-center rounded-full border border-ml-hairline bg-ml-canvas transition-colors duration-150 active:bg-ml-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ml-mint focus-visible:ring-offset-2 focus-visible:ring-offset-ml-canvas"
        >
          {provider.icon}
        </button>
      ))}
    </div>
  );
}

export function PasskeyButton({ onClick }: { onClick: () => void }) {
  return (
    <SecondaryButton type="button" onClick={onClick}>
      <KeyRound className="h-4 w-4" strokeWidth={1.75} />
      Đăng nhập bằng mã khóa
    </SecondaryButton>
  );
}
