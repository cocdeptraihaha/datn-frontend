"use client";

import type { UseFormRegisterReturn } from "react-hook-form";

type CheckoutTextFieldProps = {
  id: string;
  label: string;
  type: "text" | "tel" | "email";
  placeholder: string;
  autoComplete: string;
  inputMode?: "tel";
  required?: boolean;
  registration: UseFormRegisterReturn;
  error?: string;
  wrapperClassName?: string;
};

export default function CheckoutTextField({
  id,
  label,
  type,
  placeholder,
  autoComplete,
  inputMode,
  required,
  registration,
  error,
  wrapperClassName,
}: CheckoutTextFieldProps) {
  return (
    <div className={wrapperClassName ?? "space-y-1.5"}>
      <label
        htmlFor={id}
        className="text-xs font-semibold text-tenant-foreground max-sm:text-sm"
      >
        {label}
        {required ? (
          <>
            {" "}
            <span className="text-rose-500">*</span>
          </>
        ) : null}
      </label>
      <input
        id={id}
        type={type}
        autoComplete={autoComplete}
        inputMode={inputMode}
        placeholder={placeholder}
        aria-required={required ? "true" : undefined}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="w-full px-4 py-2.5 max-sm:min-h-12 max-sm:text-base text-sm bg-tenant-background rounded-xl border border-tenant-foreground/10 text-tenant-foreground placeholder:text-tenant-foreground/50 focus:bg-tenant-surface focus:border-tenant-primary outline-none focus:ring-2 focus:ring-tenant-primary/20"
        {...registration}
      />
      {error ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-xs text-rose-600 max-sm:text-sm"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}
