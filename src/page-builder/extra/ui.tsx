import Link from "next/link";
import type { ReactNode } from "react";
import { isExternalHref, safeHref } from "@/page-builder/components/links";
import type { HeadingStyle } from "./types";

export const headingFontClass = (style?: HeadingStyle | null): string =>
  style === "serif" ? "font-serif" : "font-sans";

export const actionButtonClass =
  "inline-flex items-center justify-center gap-2 rounded-full bg-tenant-primary px-5 py-2.5 text-sm font-semibold text-tenant-primary-foreground shadow-sm shadow-tenant-primary/25 transition hover:bg-tenant-primary/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2";

export const cardClass =
  "rounded-3xl border border-tenant-foreground/10 bg-tenant-surface shadow-sm shadow-tenant-foreground/[0.03]";

export function hasSafeHref(href?: string | null): boolean {
  return safeHref(href) !== null;
}

export function SmartLink({
  href,
  className,
  children,
  ariaLabel,
}: {
  href?: string | null;
  className?: string;
  children: ReactNode;
  ariaLabel?: string;
}) {
  const target = safeHref(href);

  if (!target) {
    return null;
  }

  if (isExternalHref(target)) {
    return (
      <a
        href={target}
        target="_blank"
        rel="noopener noreferrer"
        className={className}
        aria-label={ariaLabel}
      >
        {children}
      </a>
    );
  }

  return (
    <Link href={target} className={className} aria-label={ariaLabel}>
      {children}
    </Link>
  );
}

export function SectionHeader({
  eyebrow,
  title,
  description,
  headingStyle = "sans",
  align = "left",
  className = "",
}: {
  eyebrow?: string;
  title?: string;
  description?: string;
  headingStyle?: HeadingStyle;
  align?: "left" | "center";
  className?: string;
}) {
  if (!eyebrow && !title && !description) {
    return null;
  }

  return (
    <div
      className={`space-y-3 ${
        align === "center" ? "mx-auto max-w-2xl text-center" : "max-w-2xl"
      } ${className}`}
    >
      {eyebrow ? (
        <p className="inline-flex items-center rounded-full bg-tenant-primary px-3 py-1 text-[11px] font-bold uppercase tracking-[0.18em] text-tenant-primary-foreground">
          {eyebrow}
        </p>
      ) : null}
      {title ? (
        <h2
          className={`break-words text-2xl font-bold leading-tight tracking-tight text-tenant-foreground sm:text-3xl ${headingFontClass(headingStyle)}`}
        >
          {title}
        </h2>
      ) : null}
      {description ? (
        <p className="sf-muted whitespace-pre-line break-words text-sm leading-7 sm:text-base">
          {description}
        </p>
      ) : null}
    </div>
  );
}

export function EmptyState({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-2xl border border-dashed border-tenant-foreground/20 bg-tenant-surface/60 px-4 py-6 text-center text-sm sf-muted ${className}`}
    >
      {children}
    </div>
  );
}
