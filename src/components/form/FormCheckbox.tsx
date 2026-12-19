"use client";

import { useId, type InputHTMLAttributes, type ReactNode } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import FormFieldError from "./FormFieldError";

const CHECKBOX_LABEL_CLASS =
  "flex items-center gap-2 cursor-pointer text-xs font-semibold text-[var(--app-card-foreground)]";
const CHECKBOX_INPUT_CLASS =
  "rounded border-[var(--app-input)] text-[var(--app-accent-foreground)] focus:ring-[var(--app-focus)]";

type NativeCheckboxProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "id" | "name" | "onChange" | "onBlur" | "className" | "type"
>;

export interface FormCheckboxProps extends NativeCheckboxProps {
  id?: string;
  label: ReactNode;
  error?: string;
  registration: UseFormRegisterReturn;
  labelClassName?: string;
  inputClassName?: string;
  errorClassName?: string;
}

export default function FormCheckbox({
  id,
  label,
  error,
  registration,
  labelClassName = CHECKBOX_LABEL_CLASS,
  inputClassName = CHECKBOX_INPUT_CLASS,
  errorClassName,
  ...props
}: FormCheckboxProps) {
  const generatedId = useId();
  const resolvedId =
    id ?? `field-${generatedId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const { ref, name, onChange, onBlur } = registration;

  return (
    <>
      <label htmlFor={resolvedId} className={labelClassName}>
        <input
          id={resolvedId}
          ref={ref}
          type="checkbox"
          name={name}
          onChange={onChange}
          onBlur={onBlur}
          className={inputClassName}
          {...props}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${resolvedId}-error` : undefined}
        />
        {label}
      </label>
      <FormFieldError
        id={`${resolvedId}-error`}
        message={error}
        className={errorClassName}
      />
    </>
  );
}
