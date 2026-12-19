import type { ReactNode } from "react";
import FormFieldError from "./FormFieldError";

export const FIELD_LABEL_CLASS =
  "block text-xs font-semibold uppercase text-[var(--app-muted-foreground)] mb-1";
export const FIELD_COMPACT_LABEL_CLASS =
  "block text-[11px] font-medium text-[var(--app-muted-foreground)] mb-1";
export const FIELD_HINT_CLASS =
  "mt-1 text-xs text-[var(--app-muted-foreground)]";

export interface FieldProps {
  id: string;
  label: string;
  required?: boolean;
  hint?: string;
  error?: string;
  className?: string;
  labelClassName?: string;
  hintClassName?: string;
  errorClassName?: string;
  children: ReactNode;
}

export function Field({
  id,
  label,
  required = false,
  hint,
  error,
  className,
  labelClassName = FIELD_LABEL_CLASS,
  hintClassName = FIELD_HINT_CLASS,
  errorClassName,
  children,
}: FieldProps) {
  const labelText =
    required && !label.trimEnd().endsWith("*") ? `${label} *` : label;

  return (
    <div className={className}>
      <label htmlFor={id} className={labelClassName}>
        {labelText}
      </label>
      {children}
      {hint ? (
        <p id={`${id}-hint`} className={hintClassName}>
          {hint}
        </p>
      ) : null}
      <FormFieldError
        id={`${id}-error`}
        message={error}
        className={errorClassName}
      />
    </div>
  );
}

export default Field;
