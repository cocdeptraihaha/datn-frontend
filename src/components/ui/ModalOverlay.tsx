"use client";

import { type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function ModalOverlay({
  onClose,
  className,
  children,
}: {
  onClose: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      className={cn("fixed inset-0 z-50 flex items-center justify-center p-4", className)}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      {children}
    </div>
  );
}
