"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";
import { ModalOverlay } from "@/components/ui/ModalOverlay";
import { cn } from "@/lib/utils";

export interface AdminFormDialogProps {
  titleId: string;
  title: ReactNode;
  description?: ReactNode;
  onClose: () => void;
  busy?: boolean;
  panelClassName?: string;
  initialFocus?: "first-field" | "dialog";
  children: ReactNode;
}

const focusableSelector =
  "a[href], button:not([disabled]), input:not([type='hidden']):not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";

export default function AdminFormDialog({
  titleId,
  title,
  description,
  onClose,
  busy = false,
  panelClassName,
  initialFocus = "first-field",
  children,
}: AdminFormDialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  const busyRef = useRef(busy);

  useEffect(() => {
    onCloseRef.current = onClose;
    busyRef.current = busy;
  }, [onClose, busy]);

  useEffect(() => {
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = panelRef.current;
    if (panel) {
      if (initialFocus === "dialog") {
        // Keep the dialog header/customer context visible on mobile. Focusing a
        // lower textarea would scroll the overflow panel before the user acts.
        panel.scrollTop = 0;
        panel.focus({ preventScroll: true });
      } else {
        const target =
          panel.querySelector<HTMLElement>(
            "input:not([type='hidden']):not([disabled]), select:not([disabled]), textarea:not([disabled])",
          ) ??
          panel.querySelector<HTMLElement>(
            "button:not([disabled]), [href], [tabindex]:not([tabindex='-1'])",
          ) ??
          panel;
        target.focus();
      }
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (!panel) return;
      if (event.key === "Escape") {
        if (!busyRef.current) onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;
      const active = document.activeElement as HTMLElement | null;
      if (active && !panel.contains(active)) return;
      const focusable = Array.from(
        panel.querySelectorAll<HTMLElement>(focusableSelector),
      ).filter(
        (element) =>
          !element.hasAttribute("hidden") &&
          element.getAttribute("aria-hidden") !== "true",
      );
      if (focusable.length === 0) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (!active || active === panel) {
        event.preventDefault();
        (event.shiftKey ? last : first).focus();
        return;
      }
      if (event.shiftKey) {
        if (active === first) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [initialFocus]);

  const requestClose = () => {
    if (!busy) onClose();
  };

  return (
    <ModalOverlay
      onClose={requestClose}
      className="z-[70] bg-[var(--app-overlay)] backdrop-blur-sm"
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className={cn(
          "w-full max-w-md rounded-2xl border border-[var(--app-border)] bg-[var(--app-popover)] p-5 text-[var(--app-popover-foreground)] shadow-2xl",
          panelClassName,
        )}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3
              id={titleId}
              className="text-base font-bold text-[var(--app-popover-foreground)]"
            >
              {title}
            </h3>
            {description ? (
              <p className="mt-1 text-xs text-[var(--app-muted-foreground)]">{description}</p>
            ) : null}
          </div>
          <button
            type="button"
            aria-label="Đóng"
            onClick={requestClose}
            className="rounded-lg p-1 text-[var(--app-muted-foreground)] hover:bg-[var(--app-muted)] hover:text-[var(--app-popover-foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--app-focus)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        {children}
      </div>
    </ModalOverlay>
  );
}
