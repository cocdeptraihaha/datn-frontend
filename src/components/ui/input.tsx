import * as React from "react"

import { APP_FIELD_CONTROL_CLASS } from "@/components/ui/field-control"
import { cn } from "@/lib/utils"

const inputVariants = {
  default:
    "flex h-10 w-full rounded-md border border-[var(--app-input)] bg-[var(--app-card)] px-3 py-2 text-sm text-[var(--app-card-foreground)] ring-offset-[var(--app-canvas)] file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-[var(--app-muted-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50",
  field: APP_FIELD_CONTROL_CLASS,
  compact:
    "w-full px-2.5 py-1.5 text-xs border border-[var(--app-input)] rounded bg-[var(--app-card)] text-[var(--app-card-foreground)] placeholder:text-[var(--app-muted-foreground)]",
} as const

export type InputVariant = keyof typeof inputVariants

export interface InputProps
  extends React.InputHTMLAttributes<HTMLInputElement> {
  variant?: InputVariant
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, type, variant = "default", ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(inputVariants[variant], className)}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

export { Input }
