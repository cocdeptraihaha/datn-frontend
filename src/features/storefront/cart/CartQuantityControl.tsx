"use client";

import { Minus, Plus } from "lucide-react";

type CartQuantityVariant = "page" | "drawer";

const VARIANTS: Record<
  CartQuantityVariant,
  {
    container: string;
    decrement: string;
    value: string;
    increment: string;
    icon: string;
  }
> = {
  page: {
    container:
      "flex items-center border border-tenant-foreground/10 rounded-xl overflow-hidden bg-tenant-surface",
    decrement:
      "p-2 text-tenant-foreground/60 hover:bg-tenant-background hover:text-tenant-foreground disabled:cursor-not-allowed disabled:opacity-30 focus:outline-none focus-visible:ring-1 focus-visible:ring-tenant-primary max-sm:inline-flex max-sm:min-h-11 max-sm:min-w-11 max-sm:items-center max-sm:justify-center max-sm:p-0",
    value: "w-9 text-center text-xs font-bold text-tenant-foreground max-sm:w-10 max-sm:text-base",
    increment:
      "p-2 text-tenant-foreground/60 hover:bg-tenant-background hover:text-tenant-foreground disabled:cursor-not-allowed disabled:opacity-30 focus:outline-none focus-visible:ring-1 focus-visible:ring-tenant-primary max-sm:inline-flex max-sm:min-h-11 max-sm:min-w-11 max-sm:items-center max-sm:justify-center max-sm:p-0",
    icon: "w-3.5 h-3.5",
  },
  drawer: {
    container:
      "flex items-center overflow-hidden rounded-lg border border-tenant-foreground/10 bg-tenant-surface",
    decrement:
      "cursor-pointer p-1.5 text-tenant-foreground/60 transition-colors hover:bg-tenant-background disabled:cursor-not-allowed disabled:opacity-30 focus:outline-none focus-visible:ring-1 focus-visible:ring-tenant-primary max-sm:inline-flex max-sm:min-h-11 max-sm:min-w-11 max-sm:items-center max-sm:justify-center max-sm:p-0",
    value: "w-8 text-center text-xs font-semibold text-tenant-foreground max-sm:w-10 max-sm:text-base",
    increment:
      "cursor-pointer p-1.5 text-tenant-foreground/60 transition-colors hover:bg-tenant-background disabled:cursor-not-allowed disabled:opacity-30 focus:outline-none focus-visible:ring-1 focus-visible:ring-tenant-primary max-sm:inline-flex max-sm:min-h-11 max-sm:min-w-11 max-sm:items-center max-sm:justify-center max-sm:p-0",
    icon: "h-3.5 w-3.5",
  },
};

interface CartQuantityControlProps {
  variant: CartQuantityVariant;
  quantity: number;
  stockLimit: number | null;
  pending: boolean;
  blocked: boolean;
  growthBlocked?: boolean;
  onDecrement: () => void;
  onIncrement: () => void;
}

export default function CartQuantityControl({
  variant,
  quantity,
  stockLimit,
  pending,
  blocked,
  growthBlocked = false,
  onDecrement,
  onIncrement,
}: CartQuantityControlProps) {
  const styles = VARIANTS[variant];

  return (
    <div className={styles.container}>
      <button
        onClick={onDecrement}
        disabled={quantity <= 1 || stockLimit === 0 || pending || blocked}
        aria-label="Giảm số lượng"
        className={styles.decrement}
      >
        <Minus className={styles.icon} />
      </button>
      <span className={styles.value}>{quantity}</span>
      <button
        onClick={onIncrement}
        disabled={pending || blocked || growthBlocked || stockLimit === null || quantity >= stockLimit}
        aria-label="Tăng số lượng"
        className={styles.increment}
      >
        <Plus className={styles.icon} />
      </button>
    </div>
  );
}
