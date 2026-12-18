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

const presetContainer: Record<string, string> = {
  discount: "bg-rose-50",
  new: "bg-sky-50",
  bestseller: "bg-amber-50",
  trust: "bg-emerald-50",
  seasonal: "bg-violet-50",
};

const presetButton: Record<string, string> = {
  discount: "bg-rose-600 shadow-rose-600/25 focus-visible:ring-rose-600",
  new: "bg-sky-600 shadow-sky-600/25 focus-visible:ring-sky-600",
  bestseller: "bg-amber-600 shadow-amber-600/25 focus-visible:ring-amber-600",
  trust: "bg-emerald-600 shadow-emerald-600/25 focus-visible:ring-emerald-600",
  seasonal: "bg-violet-600 shadow-violet-600/25 focus-visible:ring-violet-600",
};

const presetEyebrow: Record<string, string> = {
  discount: "bg-rose-100 text-rose-700",
  new: "bg-sky-100 text-sky-700",
  bestseller: "bg-amber-100 text-amber-700",
  trust: "bg-emerald-100 text-emerald-700",
  seasonal: "bg-violet-100 text-violet-700",
};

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
  tenantStyle = false,
}: BannerContentProps) {
  const preset = slide.preset || "discount";
  const href = safeHref(slide.ctaHref);
  const isHero = layout === "hero";

  const desktopUrl = slide.desktopImage?.media?.url ?? slide.mobileImage?.media?.url;
  const mobileUrl = slide.mobileImage?.media?.url ?? slide.desktopImage?.media?.url;
  const hasDesktop = Boolean(desktopUrl);
  const hasMobile = Boolean(mobileUrl);
  const hasImage = hasDesktop || hasMobile;

  const containerClass = tenantStyle
    ? "bg-tenant-surface text-tenant-foreground"
    : presetContainer[preset] ?? presetContainer.discount;
  const buttonClass = tenantStyle
    ? "bg-tenant-primary shadow-tenant-primary/25 focus-visible:ring-tenant-primary"
    : presetButton[preset] ?? presetButton.discount;
  const buttonTextClass = tenantStyle ? "text-tenant-primary-foreground" : "text-white";
  const eyebrowClass = tenantStyle
    ? "bg-tenant-primary/10 text-tenant-primary"
    : presetEyebrow[preset] ?? presetEyebrow.discount;

  return (
    <div
      className={`relative max-w-full overflow-hidden rounded-3xl border border-tenant-foreground/10 ${containerClass}`}
    >
      <div
        className={`relative z-10 flex flex-col gap-6 ${
          isHero && hasImage ? "lg:flex-row lg:items-center" : ""
        } ${!hasImage ? "items-center justify-center text-center" : ""}`}
      >
        <div
          className={`flex flex-col ${alignClass[align] ?? alignClass.left} ${
            isHero ? "p-8 lg:p-16 lg:w-1/2" : "p-6 w-full"
          }`}
        >
          {slide.eyebrow ? (
            <span
              className={`inline-block w-fit rounded-full px-3 py-1 text-xs font-semibold ${eyebrowClass}`}
            >
              {slide.eyebrow}
            </span>
          ) : null}
          <h2
            className={`font-black tracking-tight text-tenant-foreground ${
              isHero ? "text-3xl sm:text-5xl" : "text-xl sm:text-2xl"
            }`}
          >
            {slide.title || "Chiến dịch"}
          </h2>
          {slide.description ? (
            <p
              className={`text-tenant-foreground/80 ${
                isHero ? "text-base sm:text-lg" : "text-sm"
              }`}
            >
              {slide.description}
            </p>
          ) : null}
          {slide.ctaLabel && href ? (
            <div className="pt-1">
              {isExternalHref(href) ? (
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold ${buttonTextClass} shadow-lg transition-all hover:-translate-y-0.5 hover:shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${buttonClass}`}
                >
                  {slide.ctaLabel}
                  <ArrowRight className="h-4 w-4" />
                </a>
              ) : (
                <Link
                  href={href}
                  className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold ${buttonTextClass} shadow-lg transition-all hover:-translate-y-0.5 hover:shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 ${buttonClass}`}
                >
                  {slide.ctaLabel}
                  <ArrowRight className="h-4 w-4" />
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
