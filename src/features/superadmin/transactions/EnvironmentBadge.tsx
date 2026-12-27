"use client";

import { cn } from "@/lib/utils";

export default function EnvironmentBadge({ environment }: { environment?: string | null }) {
  const value = (environment || "sandbox").toLowerCase();
  const isSandbox = value.includes("sandbox");
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-xs font-medium",
        isSandbox
          ? "border-[color:var(--sa-warning)] text-[var(--sa-warning)]"
          : "border-[color:var(--sa-accent)] text-[var(--sa-accent)]",
      )}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-current" />
      {isSandbox ? "Dữ liệu thử nghiệm" : "Giao dịch thật"}
    </span>
  );
}
