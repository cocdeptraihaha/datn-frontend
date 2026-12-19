import * as React from "react"

import { APP_FIELD_CONTROL_CLASS } from "@/components/ui/field-control"
import { cn } from "@/lib/utils"

const textareaVariants = {
  default:
    "flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 [html:has(.admin-shell)_&]:border-[var(--app-input)] [html:has(.admin-shell)_&]:bg-[var(--app-card)] [html:has(.admin-shell)_&]:text-[var(--app-card-foreground)] [html:has(.admin-shell)_&]:placeholder:text-[var(--app-muted-foreground)] [html:has(.admin-shell)_&]:ring-offset-[var(--app-canvas)] [html:has(.admin-shell)_&]:focus-visible:ring-[var(--app-focus)]",
  field:
    "w-full rounded-lg border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)] focus:border-[var(--app-focus)] focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] disabled:opacity-60",
  adminField: APP_FIELD_CONTROL_CLASS,
} as const

export type TextareaVariant = keyof typeof textareaVariants

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement> & {
  variant?: TextareaVariant
}

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, variant = "default", ...props }, ref) => {
    return (
      <textarea
        className={cn(textareaVariants[variant], className)}
        ref={ref}
        {...props}
      />
    )
  }
)
Textarea.displayName = "Textarea"

export { Textarea, textareaVariants }
