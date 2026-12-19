"use client";

import { useId, type SelectHTMLAttributes } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { Select } from "@/components/ui/select";
import Field from "./Field";

type NativeSelectProps = Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  "id" | "name" | "onChange" | "onBlur" | "className"
>;

export interface FormSelectProps extends NativeSelectProps {
  id?: string;
  label: string;
  hint?: string;
  error?: string;
  registration: UseFormRegisterReturn;
  selectClassName?: string;
  labelClassName?: string;
  fieldClassName?: string;
  hintClassName?: string;
  errorClassName?: string;
}

export default function FormSelect({
  id,
  label,
  hint,
  error,
  registration,
  selectClassName,
  labelClassName,
  fieldClassName,
  hintClassName,
  errorClassName,
  ...props
}: FormSelectProps) {
  const generatedId = useId();
  const resolvedId =
    id ?? `field-${generatedId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const describedBy =
    [hint ? `${resolvedId}-hint` : null, error ? `${resolvedId}-error` : null]
      .filter(Boolean)
      .join(" ") || undefined;
  const { ref, name, onChange, onBlur } = registration;

  return (
    <Field
      id={resolvedId}
      label={label}
      required={props.required}
      hint={hint}
      error={error}
      className={fieldClassName}
      labelClassName={labelClassName}
      hintClassName={hintClassName}
      errorClassName={errorClassName}
    >
      <Select
        id={resolvedId}
        ref={ref}
        name={name}
        onChange={onChange}
        onBlur={onBlur}
        className={selectClassName}
        {...props}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
      />
    </Field>
  );
}
