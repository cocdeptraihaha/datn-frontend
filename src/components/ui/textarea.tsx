import * as React from "react"

import { cn } from "@/lib/utils"

export type TextareaProps = React.TextareaHTMLAttributes<HTMLTextAreaElement>

const Textarea = React.forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, ...props }, ref) => {
    return (
      <textarea
        className={cn(
          "flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 [html:has(.admin-shell)_&]:border-[var(--app-input)] [html:has(.admin-shell)_&]:bg-[var(--app-card)] [html:has(.admin-shell)_&]:text-[var(--app-card-foreground)] [html:has(.admin-shell)_&]:placeholder:text-[var(--app-muted-foreground)] [html:has(.admin-shell)_&]:ring-offset-[var(--app-canvas)] [html:has(.admin-shell)_&]:focus-visible:ring-[var(--app-focus)]",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Textarea.displayName = "Textarea"

export { Textarea }
