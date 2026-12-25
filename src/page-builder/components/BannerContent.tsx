import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { safeHref, isExternalHref } from "./links";
import type { MediaValue, CampaignSlide, CampaignBannerAlign, CampaignBannerRatio } from "@/page-builder/types";

function autoAspectRatio(image?: MediaValue | null): string {
  const width = image?.media?.width;
  const height = image?.media?.height;
  if (width && height && width > 0 && height > 0) {
    return `${width}/${height}`;
  }
  return "16/9";
}

const ratioClass: Record<string, string> = {
  auto: "aspect-[16/9]",
  square: "aspect-square",
  portrait: "aspect-[3/4]",
  landscape: "aspect-[16/9]",
};

const alignClass: Record<string, string> = {
  left: "items-start text-left",
  center: "items-center text-center",
  right: "items-end text-right",
};

const containerClass = "sf-tint text-tenant-foreground";
const eyebrowClass = "bg-tenant-accent text-tenant-accent-foreground";
const buttonClass =
  "bg-tenant-primary shadow-tenant-primary/25 hover:bg-tenant-primary/90 hover:shadow-tenant-primary/30 focus-visible:ring-tenant-primary focus-visible:ring-offset-tenant-surface";
const buttonTextClass = "text-tenant-primary-foreground";

export type BannerContentProps = {
  slide: CampaignSlide;
  align?: CampaignBannerAlign;
  ratio?: CampaignBannerRatio;
  layout?: "inline" | "hero";
  tenantStyle?: boolean;
};

export default function BannerContent({
  slide,
  align = "left",
  ratio = "auto",
  layout = "inline",
}: BannerContentProps) {
  const href = safeHref(slide.ctaHref);
  const isHero = layout === "hero";

  const desktopUrl = slide.desktopImage?.media?.url ?? slide.mobileImage?.media?.url;
  const mobileUrl = slide.mobileImage?.media?.url ?? slide.desktopImage?.media?.url;
  const hasDesktop = Boolean(desktopUrl);
  const hasMobile = Boolean(mobileUrl);
  const hasImage = hasDesktop || hasMobile;

  return (
    <div
      className={`relative max-w-full overflow-hidden rounded-3xl border border-tenant-foreground/10 ${containerClass}`}
    >
      <div
        className={`relative z-10 flex flex-col gap-6 max-sm:gap-4 ${
          isHero && hasImage ? "lg:flex-row lg:items-center" : ""
        } ${!hasImage ? "items-center justify-center text-center" : ""}`}
      >
        <div
          className={`flex min-w-0 max-w-full flex-col max-sm:gap-3 max-sm:p-5 ${alignClass[align] ?? alignClass.left} ${
            isHero ? "p-8 lg:p-16 lg:w-1/2" : "p-6 w-full"
          }`}
        >
          {slide.eyebrow ? (
            <span
              className={`inline-block max-w-full w-fit break-words rounded-full px-3 py-1 text-xs font-semibold ${eyebrowClass}`}
            >
              {slide.eyebrow}
            </span>
          ) : null}
          <h2
            className={`break-words font-bold tracking-tight text-tenant-foreground ${
              isHero ? "text-[1.75rem] leading-[1.18] sm:text-4xl lg:text-[2.5rem]" : "text-xl sm:text-[1.375rem]"
            }`}
          >
            {slide.title || "Chiến dịch"}
          </h2>
          {slide.description ? (
            <p
              className={`break-words text-tenant-foreground/80 ${
                isHero ? "text-base sm:text-lg" : "text-sm max-sm:text-base"
              }`}
            >
              {slide.description}
            </p>
          ) : null}
          {slide.ctaLabel && href ? (
            <div className="max-w-full pt-1 max-sm:pt-0">
              {isExternalHref(href) ? (
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold ${buttonTextClass} shadow-lg transition-all hover:-translate-y-0.5 hover:shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${buttonClass} max-sm:min-h-12 max-sm:w-full max-sm:justify-center max-sm:px-5 max-sm:text-base max-sm:break-words`}
                >
                  {slide.ctaLabel}
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </a>
              ) : (
                <Link
                  href={href}
                  className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold ${buttonTextClass} shadow-lg transition-all hover:-translate-y-0.5 hover:shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${buttonClass} max-sm:min-h-12 max-sm:w-full max-sm:justify-center max-sm:px-5 max-sm:text-base max-sm:break-words`}
                >
                  {slide.ctaLabel}
                  <ArrowRight className="h-4 w-4 shrink-0" />
                </Link>
              )}
            </div>
          ) : null}
        </div>

        {hasDesktop ? (
          <div
            className={`relative hidden w-full overflow-hidden bg-tenant-background sm:block ${
              isHero
                ? "lg:w-1/2 aspect-[16/9] lg:aspect-auto lg:h-full min-h-[320px]"
                : `aspect-[21/9] ${ratioClass[ratio] ?? ratioClass.auto}`
            }`}
            style={
              !isHero && ratio === "auto"
                ? { aspectRatio: autoAspectRatio(slide.desktopImage) }
                : undefined
            }
          >
            <Image
              src={desktopUrl ?? ""}
              alt={slide.desktopImage?.alt || slide.mobileImage?.alt || slide.title || ""}
              fill
              unoptimized
              sizes={
                isHero ? "(min-width: 1024px) 50vw, 100vw" : "(min-width: 1024px) 50vw, 100vw"
              }
              className="object-cover"
            />
          </div>
        ) : null}
        {hasMobile ? (
          <div
            className={`relative block w-full overflow-hidden bg-tenant-background sm:hidden ${
              ratioClass[ratio] ?? "aspect-[16/9]"
            }`}
            style={ratio === "auto" ? { aspectRatio: autoAspectRatio(slide.mobileImage) } : undefined}
          >
            <Image
              src={mobileUrl ?? ""}
              alt={slide.mobileImage?.alt || slide.desktopImage?.alt || slide.title || ""}
              fill
              unoptimized
              sizes="100vw"
              className="object-cover"
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
