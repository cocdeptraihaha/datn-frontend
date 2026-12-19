"use client";

import { useId, type InputHTMLAttributes } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { Input, type InputVariant } from "@/components/ui/input";
import Field, { FIELD_COMPACT_LABEL_CLASS } from "./Field";

type NativeInputProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "id" | "name" | "onChange" | "onBlur" | "className"
>;

export interface FormInputProps extends NativeInputProps {
  id?: string;
  label: string;
  hint?: string;
  error?: string;
  registration: UseFormRegisterReturn;
  inputVariant?: InputVariant;
  inputClassName?: string;
  labelClassName?: string;
  fieldClassName?: string;
  hintClassName?: string;
  errorClassName?: string;
}

export default function FormInput({
  id,
  label,
  hint,
  error,
  registration,
  inputVariant = "field",
  inputClassName,
  labelClassName,
  fieldClassName,
  hintClassName,
  errorClassName,
  ...props
}: FormInputProps) {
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
      labelClassName={
        labelClassName ??
        (inputVariant === "compact" ? FIELD_COMPACT_LABEL_CLASS : undefined)
      }
      hintClassName={hintClassName}
      errorClassName={errorClassName}
    >
      <Input
        id={resolvedId}
        ref={ref}
        name={name}
        onChange={onChange}
        onBlur={onBlur}
        variant={inputVariant}
        className={inputClassName}
        {...props}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
      />
    </Field>
  );
}
