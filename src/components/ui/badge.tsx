import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-[var(--app-focus)] focus:ring-offset-2 focus:ring-offset-[var(--app-canvas)]",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-[var(--app-primary)] text-[var(--app-primary-foreground)] hover:bg-[var(--app-primary-hover)]",
        secondary:
          "border-transparent bg-[var(--app-muted)] text-[var(--app-card-foreground)] hover:bg-[var(--app-accent)] hover:text-[var(--app-accent-foreground)]",
        destructive:
          "border-transparent bg-[var(--app-danger)] text-[var(--app-card)] hover:opacity-90",
        outline: "border-[var(--app-border)] text-[var(--app-card-foreground)]",
        success: "border-[var(--app-success-border)] bg-[var(--app-success-bg)] text-[var(--app-success)]",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  }
)

export interface BadgeProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  )
}

export { Badge, badgeVariants }
