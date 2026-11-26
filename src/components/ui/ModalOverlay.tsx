"use client";

import { type ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * Full-screen modal backdrop with the same dismiss behaviour as the Radix
 * dialogs: a press that starts on the backdrop closes the modal. Presses that
 * start inside the panel are ignored (the target check also prevents a drag
 * from inside the panel to the backdrop from closing it).
 */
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
