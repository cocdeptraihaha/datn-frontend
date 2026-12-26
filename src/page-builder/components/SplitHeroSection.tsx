import { createElement } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { isExternalHref, safeHref } from "@/page-builder/components/links";
import type { SplitHeroSectionProps } from "@/page-builder/types";
import { bodyTypographyClassName, headingTypographyClassName, resolveHeadingLevel, textAlignmentClassName } from "./text-typography";

const ratioClass: Record<string, string> = {
  portrait: "aspect-[3/4]",
  square: "aspect-square",
  landscape: "aspect-[4/3]",
};

const ctaClass =
  "inline-flex items-center justify-center gap-2 rounded-full bg-tenant-primary px-7 py-3 text-sm font-bold text-tenant-primary-foreground shadow-lg shadow-tenant-primary/20 transition hover:-translate-y-0.5 hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 max-sm:min-h-12 max-sm:w-full max-sm:px-6 max-sm:text-base";

export default function SplitHeroSection({
  eyebrow,
  title,
  description,
  buttonLabel,
  buttonHref,
  image,
  imagePosition = "right",
  imageRatio = "portrait",
  objectPosition = "center 30%",
  ...typography
}: SplitHeroSectionProps) {
  const imageUrl = image?.media?.url;
  const headingTag = resolveHeadingLevel(typography.headingLevel, "h1");
  const headingClass = headingTypographyClassName(typography, { size: "text-[1.75rem] sm:text-4xl lg:text-[2.5rem]", weight: "font-bold" });
  const bodyClass = bodyTypographyClassName(typography, { size: "text-sm sm:text-base" });
  const bodyAlign = typography.textAlignment === "center" ? "mx-auto" : typography.textAlignment === "right" ? "ml-auto" : "";
  const href = safeHref(buttonHref);
  const showButton = Boolean(buttonLabel && href) && href !== null;
  const imageOrder = imagePosition === "left" ? "lg:order-1" : "lg:order-2";
  const textOrder = imagePosition === "left" ? "lg:order-2" : "lg:order-1";
  const imageAlt = image?.alt || image?.media?.alt_text || title || "";
  const ratio = ratioClass[imageRatio] ?? ratioClass.portrait;

  return (
    <section className="relative overflow-hidden rounded-[2rem] border border-tenant-foreground/10 bg-tenant-surface shadow-sm shadow-tenant-foreground/[0.03]">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full bg-tenant-accent/20 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-24 -left-20 h-64 w-64 rounded-full bg-tenant-accent/10 blur-3xl"
      />

      <div className="relative grid gap-8 p-6 max-sm:gap-6 max-sm:p-5 sm:p-10 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:gap-12 lg:p-14">
        <div className={`min-w-0 space-y-5 max-sm:space-y-4 ${textOrder} ${textAlignmentClassName(typography.textAlignment)}`}>
          {eyebrow ? (
            <p className="inline-flex max-w-full items-center break-words rounded-full bg-tenant-accent px-3 py-1 text-[11px] font-bold uppercase tracking-[0.16em] text-tenant-accent-foreground">
              {eyebrow}
            </p>
          ) : null}
          {title ? (
            createElement(headingTag, { className: `whitespace-pre-line break-words [overflow-wrap:anywhere] leading-[1.18] tracking-[-0.03em] text-tenant-foreground ${headingClass}` }, title)
          ) : null}
          {description ? (
            <p className={`max-w-md whitespace-pre-line break-words [overflow-wrap:anywhere] leading-7 text-tenant-foreground/75 ${bodyClass} ${bodyAlign}`}>
              {description}
            </p>
          ) : null}
          {showButton && href ? (
            isExternalHref(href) ? (
              <a href={href} target="_blank" rel="noopener noreferrer" className={ctaClass}>
                {buttonLabel}
                <ArrowRight className="h-4 w-4 shrink-0" />
              </a>
            ) : (
              <Link href={href} className={ctaClass}>
                {buttonLabel}
                <ArrowRight className="h-4 w-4 shrink-0" />
              </Link>
            )
          ) : null}
        </div>

        <div className={`relative min-w-0 ${imageOrder}`}>
          {imageUrl ? (
            <div
              className={`relative overflow-hidden rounded-[1.75rem] border border-tenant-foreground/10 bg-tenant-background shadow-xl shadow-tenant-foreground/10 ${ratio} max-sm:aspect-[4/5]`}
            >
              <Image
                src={imageUrl}
                alt={imageAlt}
                fill
                unoptimized
                priority
                sizes="(min-width: 1024px) 45vw, 100vw"
                className="object-cover"
                style={objectPosition ? { objectPosition } : undefined}
              />
            </div>
          ) : (
            <div
              className={`flex items-center justify-center rounded-[1.75rem] border border-dashed border-tenant-foreground/15 bg-tenant-background text-tenant-foreground/30 ${ratio}`}
            >
              <Sparkles className="h-10 w-10" aria-hidden />
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
