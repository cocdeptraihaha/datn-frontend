import { createElement } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { isExternalHref, safeHref } from "./links";
import type { PromoBannerProps } from "@/page-builder/types";
import { bodyTypographyClassName, headingTypographyClassName, resolveHeadingLevel } from "./text-typography";

const alignClass: Record<string, string> = {
  left: "",
  center: "mx-auto max-w-2xl text-center",
  right: "ml-auto max-w-2xl text-right",
};

const buttonAlignClass: Record<string, string> = {
  left: "",
  center: "justify-center",
  right: "justify-end",
};

export default function PromoBanner({
  title,
  description,
  buttonLabel,
  buttonHref,
  image,
  align = "left",
  ...typography
}: PromoBannerProps) {
  const imageUrl = image?.media?.url;
  const headingTag = resolveHeadingLevel(typography.headingLevel, "h2");
  const headingClass = headingTypographyClassName(typography, { size: "text-[1.375rem] sm:text-[1.625rem]", weight: "font-bold" });
  const bodyClass = bodyTypographyClassName(typography, { size: "text-sm sm:text-base" });
  const href = safeHref(buttonHref);
  const showButton = Boolean(buttonLabel && href);
  const buttonClass =
    "inline-flex items-center gap-2 rounded-full bg-tenant-primary px-5 py-2.5 text-sm font-semibold text-tenant-primary-foreground shadow-lg shadow-tenant-primary/25 transition-all hover:-translate-y-0.5 hover:bg-tenant-primary/90 hover:shadow-xl hover:shadow-tenant-primary/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface";
  return (
    <section className="relative overflow-hidden rounded-3xl border border-tenant-foreground/10 bg-tenant-surface text-tenant-foreground shadow-sm shadow-tenant-foreground/[0.02]">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-tenant-primary/15 blur-3xl"
      />
      <div
        className={`relative grid gap-6 p-6 sm:p-8 ${
          imageUrl ? "lg:grid-cols-[1.2fr_0.8fr] lg:items-center" : ""
        }`}
      >
        <div className={`min-w-0 space-y-3 ${alignClass[align] ?? alignClass.left}`}>
          {createElement(headingTag, { className: `break-words [overflow-wrap:anywhere] tracking-tight text-tenant-foreground ${headingClass}` }, title)}
          {description ? (
            <p className={`break-words [overflow-wrap:anywhere] leading-relaxed text-tenant-foreground/80 ${bodyClass}`}>{description}</p>
          ) : null}
          {showButton ? (
            <div className={`flex pt-1 ${buttonAlignClass[align] ?? buttonAlignClass.left}`}>
              {isExternalHref(href as string) ? (
                <a href={href as string} target="_blank" rel="noopener noreferrer" className={buttonClass}>
                  {buttonLabel}
                  <ArrowRight className="h-4 w-4" />
                </a>
              ) : (
                <Link href={href as string} className={buttonClass}>
                  {buttonLabel}
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          ) : null}
        </div>
        {imageUrl ? (
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-tenant-surface/70 bg-tenant-surface shadow-lg shadow-tenant-foreground/10 ring-1 ring-tenant-foreground/10">
            <Image
              src={imageUrl}
              alt={image?.alt || title}
              fill
              unoptimized
              sizes="(min-width: 1024px) 40vw, 100vw"
              className="object-cover"
            />
          </div>
        ) : null}
      </div>
    </section>
  );
}