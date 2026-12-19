"use client";

import { useId, type TextareaHTMLAttributes } from "react";
import type { UseFormRegisterReturn } from "react-hook-form";
import { Textarea, type TextareaVariant } from "@/components/ui/textarea";
import Field from "./Field";

type NativeTextareaProps = Omit<
  TextareaHTMLAttributes<HTMLTextAreaElement>,
  "id" | "name" | "onChange" | "onBlur" | "className"
>;

export interface FormTextareaProps extends NativeTextareaProps {
  id?: string;
  label: string;
  hint?: string;
  error?: string;
  registration: UseFormRegisterReturn;
  textareaVariant?: TextareaVariant;
  textareaClassName?: string;
  labelClassName?: string;
  fieldClassName?: string;
  hintClassName?: string;
  errorClassName?: string;
}

export default function FormTextarea({
  id,
  label,
  hint,
  error,
  registration,
  textareaVariant = "field",
  textareaClassName,
  labelClassName,
  fieldClassName,
  hintClassName,
  errorClassName,
  ...props
}: FormTextareaProps) {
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
      <Textarea
        id={resolvedId}
        ref={ref}
        name={name}
        onChange={onChange}
        onBlur={onBlur}
        variant={textareaVariant}
        className={textareaClassName}
        {...props}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
      />
    </Field>
  );
}
