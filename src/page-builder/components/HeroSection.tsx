import { createElement } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import type { HeroProps } from "@/page-builder/types";
import { bodyTypographyClassName, headingTypographyClassName, resolveHeadingLevel, textAlignmentClassName } from "./text-typography";

export default function HeroSection({
  eyebrow,
  title,
  description,
  buttonLabel,
  buttonHref,
  image,
  ...typography
}: HeroProps) {
  const imageUrl = image?.media?.url;
  const headingTag = resolveHeadingLevel(typography.headingLevel, "h1");
  const headingClass = headingTypographyClassName(typography, { size: "text-[1.75rem] sm:text-4xl lg:text-[2.5rem]", weight: "font-bold" });
  const bodyClass = bodyTypographyClassName(typography, { size: "text-sm sm:text-base max-sm:text-base" });
  const bodyAlign = typography.textAlignment === "center" ? "mx-auto" : typography.textAlignment === "right" ? "ml-auto" : "";

  return (
    <section className="sf-hero relative overflow-hidden rounded-[2rem] border border-tenant-foreground/10 text-tenant-foreground shadow-sm shadow-tenant-foreground/5">
      <div
        aria-hidden
        className="pointer-events-none absolute -right-24 -top-28 h-80 w-80 rounded-full bg-tenant-primary/15 blur-3xl"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute -bottom-28 -left-20 h-72 w-72 rounded-full bg-tenant-accent/10 blur-3xl"
      />

      <div className="relative grid gap-10 p-8 sm:p-12 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:p-16 max-sm:gap-6 max-sm:p-5">
        <div className={`max-w-2xl min-w-0 space-y-5 max-sm:space-y-4 ${textAlignmentClassName(typography.textAlignment)}`}>
          {eyebrow ? (
            <span className="inline-flex max-w-full items-center gap-1.5 break-words rounded-full bg-tenant-accent px-3 py-1 text-xs font-semibold text-tenant-accent-foreground shadow-sm shadow-tenant-accent/25">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              {eyebrow}
            </span>
          ) : null}
          {createElement(headingTag, { className: `break-words [overflow-wrap:anywhere] leading-[1.18] tracking-tight text-tenant-foreground ${headingClass}` }, title)}
          {description ? (
            <p className={`max-w-xl break-words [overflow-wrap:anywhere] leading-relaxed text-tenant-foreground/80 ${bodyClass} ${bodyAlign}`}>
              {description}
            </p>
          ) : null}
          {buttonLabel && buttonHref ? (
            <div className="pt-1 max-sm:pt-0">
              <Link
                href={buttonHref}
                className="inline-flex items-center gap-2 rounded-full bg-tenant-primary px-6 py-3 text-sm font-semibold text-tenant-primary-foreground shadow-lg shadow-tenant-primary/25 transition-all hover:-translate-y-0.5 hover:bg-tenant-primary/90 hover:shadow-xl hover:shadow-tenant-primary/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-tenant-primary focus-visible:ring-offset-2 focus-visible:ring-offset-tenant-surface max-sm:min-h-12 max-sm:w-full max-sm:justify-center max-sm:px-5 max-sm:text-base max-sm:break-words"
              >
                {buttonLabel}
                <ArrowRight className="h-4 w-4 shrink-0" />
              </Link>
            </div>
          ) : null}
        </div>

        {imageUrl ? (
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl border border-tenant-surface/70 bg-tenant-surface shadow-xl shadow-tenant-foreground/10 ring-1 ring-tenant-foreground/10">
            <Image
              src={imageUrl}
              alt={image?.alt || title}
              fill
              unoptimized
              sizes="(min-width: 1024px) 40vw, 100vw"
              className="object-cover"
              priority
            />
          </div>
        ) : (
          <div aria-hidden className="relative hidden items-center justify-center lg:flex">
            <div className="relative h-64 w-64">
              <div className="absolute inset-0 rounded-full border border-tenant-foreground/20" />
              <div className="absolute inset-8 rounded-full border border-tenant-foreground/15" />
              <div className="absolute inset-16 rounded-full bg-tenant-surface shadow-xl shadow-tenant-primary/10 ring-1 ring-tenant-foreground/10" />
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-tenant-primary text-tenant-primary-foreground shadow-lg shadow-tenant-primary/30">
                  <Sparkles className="h-7 w-7" />
                </span>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
