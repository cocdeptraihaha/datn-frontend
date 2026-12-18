"use client";

import { useId } from "react";
import type { InputHTMLAttributes, ReactNode } from "react";
import { AlertCircle, CheckCircle2 } from "lucide-react";

export const authInputClass =
  "h-12 w-full rounded-xl border border-tenant-foreground/10 bg-tenant-surface px-4 text-sm text-tenant-foreground shadow-sm shadow-tenant-foreground/[0.02] outline-none transition-colors placeholder:text-tenant-foreground/50 hover:border-tenant-foreground/20 focus:border-tenant-primary focus:ring-4 focus:ring-tenant-primary/15 disabled:cursor-not-allowed disabled:bg-tenant-background";

export const authPrimaryButtonClass =
  "inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-tenant-primary px-5 text-sm font-semibold text-tenant-primary-foreground shadow-lg shadow-tenant-primary/25 transition-all hover:-translate-y-0.5 hover:shadow-xl hover:shadow-tenant-primary/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface disabled:cursor-not-allowed disabled:opacity-60 disabled:hover:translate-y-0 disabled:hover:shadow-lg";

interface AuthFieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "className"> {
  label: string;
  icon?: ReactNode;
  labelAction?: ReactNode;
  hint?: string;
  error?: string;
  className?: string;
}

export function AuthField({
  label,
  icon,
  labelAction,
  hint,
  error,
  id,
  className = "",
  ...inputProps
}: AuthFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const hintId = hint && !error ? `${inputId}-hint` : undefined;
  const errorId = error ? `${inputId}-error` : undefined;

  return (
    <div>
      <div className="mb-1.5 flex min-h-5 items-center justify-between gap-3">
        <label htmlFor={inputId} className="text-sm font-semibold text-tenant-foreground">
          {label}
        </label>
        {labelAction}
      </div>
      <div className="relative">
        {icon ? (
          <span className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-tenant-foreground/50 [&>svg]:h-[18px] [&>svg]:w-[18px]">
            {icon}
          </span>
        ) : null}
        <input
          id={inputId}
          aria-describedby={errorId ?? hintId}
          aria-invalid={error ? true : undefined}
          className={`${authInputClass} ${icon ? "pl-11" : ""} ${
            error ? "!border-rose-300 focus:!border-rose-400 focus:ring-rose-100" : ""
          } ${className}`.trim()}
          {...inputProps}
        />
      </div>
      {error ? (
        <p id={errorId} className="mt-1.5 text-xs font-medium text-rose-600">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="mt-1.5 text-xs sf-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function AuthNotice({
  tone = "success",
  children,
}: {
  tone?: "success" | "error";
  children: ReactNode;
}) {
  const isError = tone === "error";

  return (
    <div
      role={isError ? "alert" : "status"}
      className={`flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm ${
        isError
          ? "border-rose-200/80 bg-rose-50 text-rose-700"
          : "border-emerald-200/80 bg-emerald-50 text-emerald-700"
      }`}
    >
      {isError ? (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      ) : (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
      )}
      <p className="leading-snug">{children}</p>
    </div>
  );
}
